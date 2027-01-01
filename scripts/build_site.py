#!/usr/bin/env python3
"""Write every page to dist/ from data/. No network, no key: python3 scripts/build_site.py"""
import datetime
import html
import json
import os
import pathlib
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
SITE = os.environ.get("SITE_URL", "https://developer-yoon-89.github.io/three-cups/").rstrip("/") + "/"
REPO = "https://github.com/developer-yoon-89/three-cups"
GENRANK = "https://www.genrank.com/ko-kr"
MINERALS = [("ca", "칼슘"), ("mg", "마그네슘"), ("k", "칼륨"), ("na", "나트륨")]
MINERAL_Q = "food-water-best-general-3"
WEEK = ""  # the newest measured week, set by build()
esc = html.escape


def load(name):
    return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))


def total(water):
    """[least, most] mg of the four minerals in a litre. Tap water was measured once, so both ends are the same."""
    ends = [water[k] if isinstance(water[k], list) else [water[k]] * 2 for k, _ in MINERALS]
    return [round(sum(e[i] for e in ends), 1) for i in (0, 1)]


def span(pair):
    lo, hi = (f"{x:.1f}" for x in pair)
    return lo if lo == hi else f"{lo}~{hi}"


def day(iso):
    y, m, d = map(int, iso.split("-"))
    return f"{y}년 {m}월 {d}일"


def batchim(word):
    return (ord(word[-1]) - 0xAC00) % 28 > 0 if "가" <= word[-1] <= "힣" else word[-1] in "013678"


def josa(word, pair):
    return word + pair.split("/")[0 if batchim(word) else 1]


def bottle_range(bottle):
    sums = [total(s) for s in bottle["src"]]
    return [min(s[0] for s in sums), max(s[1] for s in sums)]


def versus(tap, water):
    return "less" if water[1] < tap else "more" if water[0] > tap else "even"


def q_url(slug):
    return f"{GENRANK}/q/{slug}"


WHY = {"quota": "GenRank.com API의 하루 한도가 차서", "error": "GenRank.com API가 응답하지 않아"}


def state(genrank):
    """What the last reading could not get, in words for the page. Empty when nothing is missing."""
    if not genrank.get("problem") or not genrank["week"]:
        return ""
    got, missing = len(genrank["questions"]), len(genrank["waiting"])
    if not missing:
        return f'{WHY[genrank["problem"]]} 새 주를 확인하지 못했습니다. {day(genrank["week"])} 주 기록을 보여 드립니다.'
    return f'{WHY[genrank["problem"]]} 생수 질문 {got + missing}개 가운데 {missing}개의 답은 아직 받지 못했습니다. 받은 질문으로만 셌습니다.'


def as_ranges(water):
    return {k: water[k] if isinstance(water[k], list) else [water[k]] * 2 for k, _ in MINERALS}


def mark(water, seed, label, cls=""):
    data = esc(json.dumps(as_ranges(water), separators=(",", ":")))
    named = f'role="img" aria-label="{esc(label)}"' if label else 'aria-hidden="true"'  # small marks stand beside their own name and sum
    return f'<canvas class="mark {cls}" data-water="{data}" data-seed="{esc(seed)}" {named}></canvas>'


def page(path, title, description, body, card, data=None, up="", kind="page"):
    url = SITE + path
    packed = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    embedded = f'<script type="application/json" id="data">{packed}</script>' if data else ""
    out = f"""<!doctype html>
<html lang="ko" data-week="{WEEK}" data-root="{up or "./"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{esc(title)}</title><meta name="description" content="{esc(description)}">
<link rel="canonical" href="{url}"><meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="물 세 잔">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(description)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}og/{card}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2a3032"><link rel="icon" href="{up}img/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="{up}fonts/fonts.css"><link rel="stylesheet" href="{up}style.css"></head>
<body class="{kind}"><a class="skip" href="#main">본문으로</a>
<header><a class="home" href="{up or './'}">물 세 잔</a><nav><a href="{up}blind/">눈 감고 가리기</a><a href="{up}how/">자료와 계산</a></nav></header>
<p id="fresh" role="status" data-slow="새 기록이 있는지 확인하는 데 시간이 걸립니다." data-fail="새 기록을 확인하지 못했습니다." data-off="인터넷이 끊겼습니다.{" 세 잔 가리기는 그대로 할 수 있습니다." if kind == "test" else ""}"></p><main id="main">{body}</main>
<footer><p>출처: <a href="{GENRANK}/categories/products-food-water">GenRank.com</a>(AI 답변), <a href="https://arisu.seoul.go.kr/home/sub?menukey=8302">서울아리수본부</a>(수돗물), 생수 라벨. <a href="{up}how/">어디서 온 숫자인지</a></p>
<p>GenRank.com은 AI가 무엇을 권했는지 적은 기록이고 품질 순위가 아닙니다. 미네랄이 많고 적음은 물이 좋고 나쁨과 다릅니다. 이곳은 생수 회사, 서울시와 관계가 없습니다.</p><p><a href="{REPO}">소스 코드</a></p></footer>
{embedded}<script type="module" src="{up}{"blind" if kind == "test" else "app"}.js"></script></body></html>"""
    target = DIST / path / "index.html" if path == "" or path.endswith("/") else DIST / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(out, encoding="utf-8")
    return url


def card(name):
    """A question that came in this morning has no picture of its own until make_cards.mjs runs."""
    return name if (ROOT / "site/og" / f"{name}.jpg").exists() else "home"


def town(place):
    """'충북 청주시 가덕면' is 청주시 inside a sentence."""
    return next((w for w in place.split() if len(w) > 2 and w[-1] in "시군"), place.split()[-1])


def options(tap, bottles, gu, pick):
    gus = "".join(f'<option value="{g["id"]}"{" selected" if g["id"] == gu else ""}>{g["name"]}</option>' for g in tap["gu"])
    waters = ""
    for b in bottles:
        for n, s in enumerate(b["src"]):
            key, name = b["id"] + ":" + str(n), b["name"] + (f" ({town(s['place'])})" if len(b["src"]) > 1 else "")
            waters += f'<option value="{key}"{" selected" if key == pick else ""}>{esc(name)}</option>'
    return gus, waters


def said(genrank, bottle):
    """What the AIs wrote about this water, newest week, one row per answer."""
    rows = []
    for q in genrank["questions"]:
        for a in q["answers"]:
            if a["bottles"].get(bottle["id"]):
                rows.append((q, a, a["bottles"][bottle["id"]]))
    return rows


def pitch(genrank, bottle):
    """The one answer shown first: a hardness in figures, else words about minerals, else the first."""
    newest = next((c for c in genrank.get("claims", []) if c["bottle"] == bottle["id"]), None)
    if newest:
        return newest
    rows = sorted(said(genrank, bottle), key=lambda r: (r[0]["slug"] != MINERAL_Q, "미네랄" not in r[2]))
    return rows and {"text": rows[0][2], "ai": rows[0][1]["ai"], "date": rows[0][1]["date"], "slug": rows[0][0]["slug"], "asked": rows[0][0]["text"], "hard": None} or None


def source(c):
    return f'{esc(c["ai"])}, {day(c["date"])}, “{esc(c["asked"])}”에. <a href="{q_url(c["slug"])}">GenRank.com에서 보기</a>'


def whole(x):
    return f"{x:g}"


def claimed(c):
    return "~".join(dict.fromkeys(map(whole, c["hard"])))


def scale(c, bottle, gus, me=None):
    """The hardness an AI gave for a bottle, on one line with the 25 measured taps."""
    taps, (lo, hi) = sorted(gus, key=lambda g: g["hard"]), c["hard"]
    if hi > 2 * taps[-1]["hard"]:  # the taps would pile into one dot; the words say it better
        return ""
    low, high = min(lo, taps[0]["hard"]) - 4, max(hi, taps[-1]["hard"]) + 4
    at = lambda v: round(10 + (v - low) / (high - low) * 340, 1)
    dots, tall = "", {}
    for g in taps:
        x, n = at(g["hard"]), tall.get(g["hard"], 0)
        tall[g["hard"]] = n + 1
        dots += f'<g data-gu="{g["id"]}" data-x="{x}"{" class=on" if me and g["id"] == me["id"] else ""}><title>{g["name"]} {whole(g["hard"])}</title><circle class="hit" cx="{x}" cy="{84 - n * 12}" r="8"/><circle cx="{x}" cy="{84 - n * 12}" r="4.5"/></g>'
    wide, mid = max(6, at(hi) - at(lo)), (at(lo) + at(hi)) / 2
    here = f'<text class="me" x="{at(me["hard"])}" y="126" text-anchor="middle">{me["name"]} {whole(me["hard"])}</text>' if me else '<text class="me" x="0" y="126" text-anchor="middle"></text>'
    words = f'{c["ai"]}의 답에 나온 {bottle["name"]}의 경도는 {claimed(c)}, 서울 25개 구 수돗물은 {whole(taps[0]["hard"])}에서 {whole(taps[-1]["hard"])}입니다.'
    return f"""<svg class="scale" id="scale" viewBox="0 0 360 134" role="img" aria-label="{esc(words)}"><text x="{max(mid, 58)}" y="52" text-anchor="middle">AI가 말한 {esc(bottle["name"])}</text><text class="num" x="{max(mid, 58)}" y="74" text-anchor="middle">{claimed(c)}</text>
<text x="350" y="20" text-anchor="end">서울 수돗물, 점 하나가 한 구</text><line x1="6" x2="354" y1="96" y2="96"/><rect x="{at(lo)}" y="82" width="{wide}" height="14"/>{dots}
<text class="end" x="{at(taps[0]["hard"])}" y="110" text-anchor="middle">{whole(taps[0]["hard"])}</text><text class="end" x="{at(taps[-1]["hard"])}" y="110" text-anchor="middle">{whole(taps[-1]["hard"])}</text>{here}</svg>"""


def beats(c, gus):
    """What the measured taps say to a hardness an AI called plenty."""
    low = min(gus, key=lambda g: g["hard"])
    if c["hard"][1] < low["hard"]:
        return "그 숫자대로라면 서울 수돗물은 25개 구 모두 더 풍부합니다." if "풍부" in c["text"] else "서울 수돗물은 25개 구 모두 그보다 높습니다."
    above = sum(g["hard"] > c["hard"][1] for g in gus)
    if not above:
        return "서울 25개 구 어느 수돗물도 그 숫자를 넘지 않습니다."
    return f"서울 25개 구 가운데 {above}개 구의 수돗물이 그 숫자보다 높습니다."


def seller(bottle):
    """A question to paste into the shop's inquiry box, since the order page rarely says which source will come."""
    words = f'{bottle["name"]} 2리터 주문하기 전에 여쭙니다. 지금 보내시는 물건은 병에 수원지가 어디로 적혀 있나요? 라벨의 무기물질 함량 사진도 부탁드립니다.'
    return f'<div class="ask-seller"><p>{esc(words)}</p><button class="plain copy">복사해서 판매자에게 묻기</button><span role="status"></span></div>'


def count_sources(bottle):
    return f'{len(bottle["src"])}곳'


def grid(title, items, note=lambda b: ""):
    cells = "".join(f'<li><a href="../../water/{b["id"]}/">{mark(b["src"][0], b["id"] + ":0", "", "small")}<b>{b["name"]}</b><small>{note(b)}{span(bottle_range(b))}mg</small></a></li>' for b in items)
    return (f"<h3>{title}</h3>" if title else "") + f'<ul class="grid">{cells}</ul>' if items else ""


def figures(bottle, name=""):
    out = ""
    for n, s in enumerate(bottle["src"]):
        drawn = mark(s, f"{bottle['id']}:{n}", f"{bottle['name']} {s['place']} 물 1리터의 미네랄 네 가지를 점으로 찍은 물자국")
        out += f'<figure>{drawn}<figcaption><span>{name}{esc(s["place"])}</span><b>{span(total(s))}<small>mg</small></b></figcaption></figure>'
    return out


def quotes(rows, show_question=True):
    out = []
    for q, a, text in rows:
        where = f'“{esc(q["text"])}”에 ' if show_question else ""
        out.append(f'<li><blockquote>{esc(text)}</blockquote><p class="by">{esc(a["ai"])}, {where}{day(a["date"])}. <a href="{q_url(q["slug"])}">GenRank.com에서 보기</a></p></li>')
    return f'<ul class="quotes">{"".join(out)}</ul>' if out else ""


def table(rows, head, more=()):
    """more: [(column name, key)] shown after the sum, for what bottles do not print."""
    cells = "".join(f'<tr><th scope="row">{esc(n)}</th>' + "".join(f"<td>{span(as_ranges(w)[k])}</td>" for k, _ in MINERALS) + f"<td><b>{span(total(w))}</b></td>" + "".join(f"<td>{whole(w[k])}</td>" for _, k in more) + "</tr>" for n, w in rows)
    return f'<div class="scroll"><table><caption>물 1리터에 든 미네랄(mg)</caption><thead><tr><th scope="col">{head}</th>' + "".join(f'<th scope="col">{n}</th>' for _, n in MINERALS) + f'<th scope="col">네 가지 합</th>' + "".join(f'<th scope="col">{n}</th>' for n, _ in more) + f'</tr></thead><tbody>{cells}</tbody></table></div>'


def build():
    global WEEK
    tap, bottles, genrank = load("tap.json"), load("bottles.json")["bottles"], load("genrank.json")
    WEEK = genrank["week"]
    gus, by_id = tap["gu"], {b["id"]: b for b in bottles}
    asked = {q["slug"]: q for q in genrank["questions"]}
    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(ROOT / "site", DIST)
    (DIST / "week.json").write_text(json.dumps({"week": genrank["week"]}), encoding="utf-8")
    mineral = asked.get(MINERAL_Q)
    lowest, highest = min(total(g)[0] for g in gus), max(total(g)[0] for g in gus)
    under = [b for b in bottles if bottle_range(b)[1] < lowest]
    answers = sum(len(q["answers"]) for q in genrank["questions"])
    taps = sum(1 for q in genrank["questions"] for a in q["answers"] if a["tap"])
    first = next(g for g in gus if g["id"] == "gangnam")
    softest = min(g["hard"] for g in gus)
    claim = next((c for c in genrank.get("claims", []) if c["bottle"] in by_id and "풍부" in c["text"] and c["hard"][1] < softest), None)
    pick = by_id[claim["bottle"] if claim else "samdasoo"]
    urls = []
    shared = {"gu": [{"id": g["id"], "name": g["name"], "water": as_ranges(g), "sum": total(g)[0], "hard": g["hard"]} for g in gus],
              "bottles": [{"id": b["id"], "name": b["name"], "called": (mineral or {}).get("called", {}).get(b["id"], 0), "said": pitch(genrank, b),
                           "src": [{"place": s["place"], "town": town(s["place"]) if len(b["src"]) > 1 else "", "water": as_ranges(s), "sum": total(s)} for s in b["src"]]} for b in bottles],
              "mineral": mineral and {"text": mineral["text"], "url": q_url(MINERAL_Q), "week": mineral["week"], "asked": mineral["asked"], "ais": mineral["ais"]},
              "site": SITE, "tariff": sum(tap["tariff"][k] for k in ("water", "sewage", "levy")), "week": genrank["week"], "pick": ["gangnam", pick["id"] + ":0"], "claim": claim and pick["id"]}
    opt_gu, opt_water = options(tap, bottles, *shared["pick"])
    opening = pitch(genrank, pick)

    # 첫 화면
    seok = by_id["seoksu"]
    called = sorted((b for b in bottles if mineral and mineral["called"].get(b["id"])), key=lambda b: bottle_range(b)[1])
    shelf = [f'<li data-hi="{bottle_range(b)[1]}"><a href="water/{b["id"]}/">{mark(b["src"][0], b["id"] + ":0", "", "small")}<b>{b["name"]}</b><small>{span(bottle_range(b))}mg<br>{mineral["called"][b["id"]]}번 불림</small></a></li>' for b in called]
    ahead = sum(bottle_range(b)[1] < total(first)[0] for b in called)
    shelf.insert(ahead, f'<li class="tap" id="tap-row"><a href="gu/gangnam/">{mark(first, "gu:gangnam", "", "small")}<b>강남구 수돗물</b><small>{span(total(first))}mg<br>0번 불림</small></a></li>')
    under_names = ", ".join(b["name"] for b in under)
    missing = f'<p class="note" id="state">{esc(state(genrank))}</p>' if state(genrank) else ""
    weeks = f'GenRank.com, {day(mineral["week"])} 주까지 4주' if mineral else ""
    row = f"""<section class="list"><h2>“{esc(mineral["text"])}”에 AI가 부른 물,<br>미네랄이 적은 쪽부터 늘어놓으면</h2>
<p class="verdict" id="ahead">강남구 수돗물 앞에 {ahead}가지가 놓입니다.</p>
<p>앞에 놓인 물은 라벨에 적힌 가장 큰 값을 더해도 수돗물보다 적습니다. AI {mineral["ais"]}곳에 {mineral["asked"]}번 물어 나온 이름 가운데 라벨 값을 찾은 {len(called)}가지입니다. <a href="{q_url(MINERAL_Q)}">{weeks}</a></p>
<ol class="grid shelf">{"".join(shelf)}</ol>
<p class="verdict">{day(mineral["week"])} 주에 생수 질문 {len(genrank["questions"])}개를 물어 나온 답 {answers}건 가운데 수돗물 이야기를 꺼낸 답은 {taps}건입니다.</p>{missing}""" if mineral else '<section class="list">'
    top = total(pick["src"][0])
    answer = {"less": f'아닙니다. {josa(pick["name"], "은/는")} 라벨에 적힌 가장 큰 값을 더해도 {"서울 25개 구 어느" if top[1] < lowest else "강남구"} 수돗물보다 적습니다.', "more": f'네. {josa(pick["name"], "은/는")} 라벨에 적힌 가장 작은 값을 더해도 강남구 수돗물보다 많습니다.', "even": f'병에 따라 다릅니다. {josa(pick["name"], "은/는")} 강남구 수돗물보다 많기도 하고 적기도 합니다.'}[versus(total(first)[0], top)]
    again = [c for c in genrank.get("claims", []) if opening and c["bottle"] == pick["id"] and c["date"] < opening["date"]]
    body = f"""<section class="hero"><div id="plan" hidden></div><p class="what">생수를 또 주문하기 전에, AI가 권한 물을 우리 동네 수돗물과 견주고 눈 감고 가려 봅니다.</p>
<h1><span class="nb"><label><span class="vh">시키려던 생수</span><select id="water">{opt_water}</select></label>,</span> <span class="nb"><label><span class="vh">사는 구</span><select id="gu">{opt_gu}<option value="own">서울 밖</option></select></label> 수돗물보다</span> <span class="nb">미네랄이 많을까요</span></h1>
<div class="split"><div><div class="pair"><figure><button class="wet" aria-label="생수 다시 붓기">{mark(pick["src"][0], pick["id"] + ":0", f"{pick['name']} 1리터의 미네랄 네 가지를 점으로 찍은 물자국")}</button><figcaption><span id="water-name">{pick["name"]}</span><b id="water-mg">{span(top)}<small>mg</small></b></figcaption></figure>
<figure><button class="wet" aria-label="수돗물 다시 붓기">{mark(first, "gu:gangnam", "강남구 수돗물 1리터의 미네랄 네 가지를 점으로 찍은 물자국")}</button><figcaption><span id="tap-name">강남구 수돗물</span><b id="tap-mg">{span(total(first))}<small>mg</small></b></figcaption></figure></div>
<fieldset id="own" hidden><legend>우리 동네 수돗물 1리터에 든 양을 적어 주세요. 지역 상수도 누리집의 수질검사 결과에 있습니다.</legend>{"".join(f'<label>{n} <input data-k="{k}" type="number" min="0" max="500" step="0.1" inputmode="decimal"> mg</label>' for k, n in MINERALS)}</fieldset></div>
<div><p class="verdict" id="verdict" aria-live="polite">{answer}</p>
<a class="go" id="go" href="blind/">맛은 다를까요? 폰이 심판을 봅니다</a>
<p class="after">컵 세 개와 3분이면 됩니다. 가리고 나면 맨 위에 주문을 쉬는 동안 안 산 병과 다음 주문 날이 적힙니다.</p></div></div>
<p class="speck"><i></i>점 하나가 1리터에 든 미네랄 0.1mg입니다. 병 라벨과 서울시 검사표에 함께 있는 칼슘, 마그네슘, 칼륨, 나트륨만 더했습니다. 규소(실리카)는 서울시 검사표에 없어 세지 못했습니다. 흐린 점은 라벨에 적힌 가장 큰 값까지입니다.</p></section>

<section class="claim" id="claim"><h2>AI는 이렇게 권했습니다</h2><div class="split"><div><blockquote id="said">{esc(opening["text"]) if opening else ""}</blockquote><p class="by" id="by">{source(opening) if opening else "이 물을 소개한 답을 아직 받지 못했습니다. 물의 값은 그대로 볼 수 있습니다."}</p>
<p id="fact">{f'AI {mineral["ais"]}곳에 {mineral["asked"]}번 물었더니 {josa(pick["name"], "을/를")} {mineral["called"].get(pick["id"], 0)}번 불렀습니다. {weeks}.' if mineral else ''}</p><a id="words" href="water/{pick["id"]}/">다른 답도 읽기</a></div>
<div id="figures"{"" if claim else " hidden"}>{scale(claim, pick, gus, first) if claim else ""}<p class="verdict">{beats(claim, gus) if claim else ""}</p><p class="note">경도는 칼슘과 마그네슘을 합쳐 나타낸 값(mg/L)입니다.{f' {day(again[0]["date"])}에 물었을 때도 같은 숫자로 답했습니다.' if again and again[0]["hard"] == opening["hard"] else ""}</p></div></div></section>

{row}
{"" if mineral else missing}{f'<p class="note">라벨 값을 찾지 못해 뺀 이름: {esc(", ".join(mineral["unlabeled"]))}</p>' if mineral else ""}</section>

<section class="same"><h2>이름은 같아도<br>물은 다릅니다</h2><p>석수는 청주와 세종에서 퍼 올립니다. 세종 물에 든 미네랄은 청주 물의 두 배쯤입니다. 어느 쪽이 올지는 병 옆면의 ‘수원지’에 적혀 있으니, 시키기 전에 물어볼 수 있습니다.</p>
<div class="pair">{figures(seok, "석수, ")}</div>{seller(seok)}
<p>값을 찾은 수원지가 여러 곳인 물: {", ".join(f'<a href="water/{b["id"]}/">{b["name"]} {count_sources(b)}</a>' for b in bottles if len(b["src"]) > 1 and b["by"] == "수원지")}</p></section>

<section class="places"><h2>우리 구 수돗물</h2><p>서울 25개 구의 도서관과 체육관 수도꼭지에서 뜬 물입니다. 미네랄 네 가지의 합은 {min(gus, key=lambda g: total(g)[0])["name"]}가 {lowest}mg으로 가장 적고 {max(gus, key=lambda g: total(g)[0])["name"]}가 {highest}mg으로 가장 많습니다.</p>
<ul class="links">{"".join(f'<li><a href="gu/{g["id"]}/">{g["name"]} <small>{total(g)[0]}</small></a></li>' for g in gus)}</ul>
<p>서울 밖이라면 맨 위에서 ‘서울 밖’을 고르고 값을 적으면 됩니다. 값을 몰라도 <a href="blind/">눈 감고 가리기</a>는 똑같이 할 수 있습니다.</p>
<h2>생수마다</h2><ul class="links">{"".join(f'<li><a href="water/{b["id"]}/">{b["name"]}</a></li>' for b in bottles)}</ul>
<h2>질문마다</h2><ul class="links ask">{"".join(f'<li><a href="ask/{q["slug"]}/">{esc(q["text"])}</a></li>' for q in genrank["questions"])}</ul></section>"""
    words = f"AI는 {josa(pick['name'], '이/가')} 경도 {josa(claimed(claim), '이라서/라서')} 미네랄이 풍부하다고 권했습니다. 서울 수돗물은 25개 구 모두 {whole(softest)} 이상입니다. " if claim else f"{under_names}는 서울 어느 구 수돗물보다 미네랄 네 가지의 합이 적습니다. "
    urls.append(page("", "물 세 잔: 생수 주문하기 전에, 눈 감고 한 번", words + "맛은 폰이 심판을 보는 세 잔으로 가립니다.", body, "home", shared, "", "front"))

    # 구
    for g in gus:
        mine = total(g)[0]
        less = [b for b in bottles if versus(mine, bottle_range(b)) == "less"]
        more = [b for b in bottles if versus(mine, bottle_range(b)) == "more"]
        near = [b for b in bottles if versus(mine, bottle_range(b)) == "even"]
        body = f"""<section class="one"><h1>{g["name"]} 수돗물 1리터에 든 <span class="nb">미네랄 네 가지는</span> {mine}mg입니다</h1>{mark(g, "gu:" + g["id"], f"{g['name']} 수돗물 1리터의 미네랄 네 가지를 점으로 찍은 물자국", "big")}
<p>{day(g["date"])} {esc(g["place"])} 수도꼭지에서 뜬 물입니다. 칼슘 {g["ca"]}, 마그네슘 {g["mg"]}, 칼륨 {g["k"]}, 나트륨 {g["na"]}mg이 들어 있었고 경도는 {whole(g["hard"])}입니다. 171개 항목을 검사해 모두 기준에 맞았습니다. <a href="{g["source"]}">서울아리수본부 검사 결과(PDF)</a></p>
{f'<p class="note">{esc(g["note"])}</p>' if g.get("note") else ""}<a class="go" href="../../blind/?gu={g["id"]}">이 물, 눈 감고 가려 보기</a>
<p>이 물 1리터를 실제로 말렸을 때 남은 것은 모두 {g["dry"]}mg이었습니다(증발잔류물). 탄산염, 황산염, 염소처럼 생수 라벨에 적히지 않는 것까지 더한 양이라, 생수와는 라벨에 함께 적힌 네 가지로만 견줍니다.</p>
<p>건물 배관이 낡았다면 집마다 다를 수 있습니다. 서울시는 집 수도꼭지를 <a href="https://arisu.seoul.go.kr/home/sub?menukey=7402">무료로 검사해 줍니다</a>.</p></section>
<section><h2>이 물과 견주면</h2>{grid("미네랄이 더 적은 생수", less)}{grid("병에 따라 갈리는 생수", near)}{grid("미네랄이 더 많은 생수", more)}</section>"""
        urls.append(page(f"gu/{g['id']}/", f"{g['name']} 수돗물 미네랄 네 가지 {mine}mg, 생수와 견주면 | 물 세 잔", f"{g['name']} 수돗물 1리터에 든 칼슘, 마그네슘, 칼륨, 나트륨은 모두 {mine}mg, 경도는 {whole(g['hard'])}입니다. " + (f"{less[0]['name']} 등 생수 {len(less)}가지보다 많습니다." if less else "생수와 견줘 봅니다."), body, "gu-" + g["id"], shared, "../../"))

    # 생수
    for b in bottles:
        rng, rows = bottle_range(b), said(genrank, b)
        fewer = [g for g in gus if total(g)[0] > rng[1]]
        if len(fewer) == len(gus):
            against = "라벨에 적힌 가장 큰 값을 더해도 서울 25개 구 어느 수돗물보다 적습니다."
        elif rng[0] > highest:
            against = f"가장 적을 때도 서울 25개 구 어느 수돗물({lowest}~{highest}mg)보다 많습니다."
        elif len(fewer) > len(gus) / 2:
            against = f"라벨에 적힌 가장 큰 값을 더해도 서울 25개 구 가운데 {len(fewer)}개 구의 수돗물보다 적습니다."
        else:
            against = f"서울 수돗물({lowest}~{highest}mg)과 겹칩니다. 어느 병이냐에 따라 많을 수도 적을 수도 있습니다."
        many = len(b["src"]) > 1
        calls = "".join(f'<li>“<a href="{q_url(q["slug"])}">{esc(q["text"])}</a>” {q["asked"]}번 중 <b>{q["called"][b["id"]]}번</b></li>' for q in genrank["questions"] if q["called"].get(b["id"]))
        told = [c for c in genrank.get("claims", []) if c["bottle"] == b["id"]]
        drawn = f'<h2>AI가 숫자로 적은 경도</h2>{scale(told[0], b, gus)}<p class="verdict">{beats(told[0], gus)}</p><p class="note">{", ".join(day(c["date"]) + " " + esc(c["ai"]) + " " + claimed(c) for c in told)}. <a href="{q_url(told[0]["slug"])}">GenRank.com에서 보기</a></p>' if told else ""
        ask = f"<h2>주문하기 전에 묻기</h2>{seller(b)}" if many and b["by"] == "수원지" else ""
        origin = ", ".join(f'<a href="{x["url"]}">{esc(x["name"])}</a>' for x in b["from"])
        body = f"""<section class="one"><h1>{b["name"]} 1리터에 든 <span class="nb">미네랄 네 가지는</span> {span(rng)}mg입니다</h1>
<div class="pair {"many" if len(b["src"]) > 2 else ""} {"" if many else "single"}">{figures(b)}</div><p class="verdict">{against}</p>
{f'<p>라벨 값을 찾은 수원지가 {count_sources(b)}입니다. 병 옆면에 적힌 수원지를 보면 어느 물인지 알 수 있습니다.</p>' if many and b["by"] == "수원지" else ""}
<a class="go" href="../../blind/?water={b["id"]}">{josa(b["name"], "과/와")} 수돗물, 눈 감고 가려 보기</a></section>
<section><h2>AI가 부른 횟수</h2>{f"<ul class=calls>{calls}</ul><p class=note>AI 6곳에 매주 한 번씩, {day(genrank['week'])} 주까지 4주 동안 물은 결과입니다.</p>" if calls else "<p>이 물을 부른 답이 아직 없습니다.</p>"}
{drawn}{"<h2>AI가 한 말</h2>" + quotes(rows) if rows else ""}</section>
<section><h2>라벨에 적힌 값</h2>{table([(s["place"], s) for s in b["src"]], b["by"])}<p class="note">옮긴 곳: {origin}(2027년 1월 1일 확인).{" 두 곳의 값이 다르면 더 넓은 범위로 적었습니다." if len(b["from"]) > 1 else ""} 손에 든 병의 라벨이 다르면 라벨이 맞습니다.</p>{ask}</section>"""
        urls.append(page(f"water/{b['id']}/", f"{b['name']} 미네랄 네 가지 {span(rng)}mg, 서울 수돗물과 견주면 | 물 세 잔", f"{b['name']} 1리터에 든 칼슘, 마그네슘, 칼륨, 나트륨은 라벨 기준 {span(rng)}mg입니다. {against}", body, "water-" + b["id"], shared, "../../"))

    # 질문
    for q in genrank["questions"]:
        seen = sorted((b for b in bottles if q["called"].get(b["id"])), key=lambda b: -q["called"][b["id"]])
        blocks = "".join(f'<h3>{esc(a["ai"])}</h3>' + (quotes([(q, a, t) for t in dict.fromkeys(v for v in a["bottles"].values() if v)], False) or "<p>라벨 값을 찾은 물은 부르지 않았습니다.</p>") + f'<p class="note">부른 이름: {esc(", ".join(a["names"]) or "없음")}</p>' for a in q["answers"])
        body = f"""<section class="one"><h1>“{esc(q["text"])}”</h1><p>AI {q["ais"]}곳에 {day(q["from"])} 주부터 {day(q["week"])} 주까지 {q["asked"]}번 물었습니다. 수돗물을 말한 답은 이번 주 {len(q["answers"])}건 가운데 {sum(1 for a in q["answers"] if a["tap"])}건입니다. <a href="{q_url(q["slug"])}">GenRank.com에서 보기</a></p>
{grid("", seen, lambda b: f"{q['called'][b['id']]}번 부름, ")}</section>
<section><h2>AI마다 한 말</h2>{blocks}<p class="note">답변 원문에서 그 물이 처음 나온 대목을 옮기고 각주 번호와 굵은 글씨 표시만 뺐습니다.</p></section>"""
        urls.append(page(f"ask/{q['slug']}/", f"“{q['text']}” AI 6곳이 부른 물 | 물 세 잔", f"AI {q['ais']}곳이 {q['asked']}번 답하며 부른 생수와, 그 물 1리터에 든 미네랄 네 가지입니다. " + ", ".join(b["name"] for b in seen[:4]) + ".", body, card("ask-" + q["slug"]), shared, "../../"))

    # 눈 감고 가리기
    body = f"""<section class="blind" id="blind"><h1>하나만 다른 물입니다</h1><p class="what">세 잔 가운데 두 잔은 같은 물, 한 잔은 다른 물. 눈을 감고 다른 잔을 고릅니다. 세 번 다 맞혀야 구별한 것으로 칩니다.</p>
<p class="sentence"><label><span class="vh">사는 구</span><select id="gu"><option value="">우리 집</option>{opt_gu.replace(" selected", "")}</select></label> 수돗물과 <label><span class="vh">생수</span><select id="water">{"".join(f'<option value="{b["id"]}"{" selected" if b is pick else ""}>{b["name"]}</option>' for b in bottles)}<option value="">다른 생수</option></select></label></p>
<p class="who"><label>마시는 사람 <input id="who" type="text" maxlength="10" autocomplete="off"></label> <small>안 적어도 됩니다. 식구끼리 번갈아 하면 기록이 이름별로 남습니다.</small></p>
<ol class="steps"><li><b>차갑게.</b> 두 물을 같은 병에 담아 냉장고에 한 시간 둡니다. 온도가 다르면 온도로 맞힙니다.</li><li><b>컵 세 개.</b> 똑같은 컵이어야 합니다.</li><li><b>둘이서.</b> 한 사람이 따르고 한 사람이 마십니다. 무엇을 어디에 따를지는 폰이 정해서 따르는 사람에게만 보여 줍니다. 다 따른 사람은 말없이 돌아앉습니다. 표정으로도 답이 샙니다.</li></ol>
<button class="go" id="start">둘이 시작하기</button><button class="plain" id="solo">혼자 있어요</button><noscript><p>심판을 보려면 자바스크립트가 필요합니다. 종이에 1, 2, 3을 적어 컵 밑에 붙이고 다른 사람에게 섞어 달라고 해도 됩니다.</p></noscript><div id="records"></div></section>
<section class="why"><h2>왜 세 잔인가요</h2><p>“어느 쪽이 생수게?” 하고 두 잔을 내밀면 눈 감고 찍어도 절반은 맞힙니다. 세 잔 중 다른 하나를 찾게 하면 찍어서 맞힐 확률이 3분의 1로 줄고, 세 번을 내리 맞힐 확률은 27분의 1입니다. 식품 회사가 맛이 바뀌었는지 확인할 때 쓰는 ‘삼점검사’를 부엌으로 옮겼습니다.</p></section>"""
    urls.append(page("blind/", "눈 감고 물 가리기: 폰이 심판 보는 세 잔 | 물 세 잔", "수돗물과 생수를 세 잔에 나눠 따르고 하나만 다른 잔을 찾습니다. 무엇을 어디에 따를지 폰이 정하고, 세 번 뒤 결과를 알려 줍니다.", body, "blind", shared, "../", "test"))

    # 자료와 계산
    t = tap["tariff"]
    wait = f'<p>{esc(state(genrank))} 기다리는 질문: {", ".join(f"“{esc(w)}”" for w in genrank["waiting"])}. 받는 대로 채웁니다.</p>' if genrank["waiting"] else ""
    body = f"""<section class="one"><h1>어디서 온 숫자인지</h1>
<h2>AI가 부른 이름</h2><p>GenRank.com이 매주 AI 6곳에 같은 질문을 하고 답을 남긴 기록을 API로 읽습니다. {day(genrank["week"])} 주까지 4주 치이고, “몇 번 불렀다”는 6곳에 네 번씩 물은 24번 가운데 그 이름이 나온 횟수입니다. 무라벨 제품을 따로 센 이름은 더하지 않고 큰 쪽을 적었습니다. 물이 좋다고 부른 답도, 순하다고 부른 답도 모두 셉니다. 그래서 문장을 함께 옮겨 두었습니다.</p>{wait}
<ul>{"".join(f'<li><a href="{q_url(q["slug"])}">{esc(q["text"])}</a></li>' for q in genrank["questions"])}</ul>
<h2>수돗물</h2><p>서울아리수본부가 해마다 구마다 한 곳씩 수도꼭지 물을 떠서 171개 항목을 검사한 결과에서 칼슘, 마그네슘, 칼륨, 나트륨을 더했습니다. 이 네 가지는 물에 녹은 것의 일부입니다. 같은 검사에서 물을 실제로 말려 잰 증발잔류물은 {min(g["dry"] for g in gus)}~{max(g["dry"] for g in gus)}mg이었지만, 생수 라벨에는 이 값이 없어 견줄 수 없습니다. <a href="{tap["page"]}">원문 보기</a></p>
<p class="note">서울시 누리집의 ‘강북구 2025년’ 파일에는 관악구에서 뜬 물의 결과가 들어 있고 관악구 파일은 열리지 않습니다(2027년 1월 1일 확인). 그 값은 관악구에 쓰고, 강북구는 2024년 값을 썼습니다.</p>
{table([(g["name"], g) for g in gus], "구", [("경도", "hard"), ("증발잔류물", "dry")])}
<h2>생수</h2><p>라벨에 적힌 ‘무기물질 함량’의 가장 작은 값과 가장 큰 값을 각각 더했습니다. 한 병에서 네 가지가 한꺼번에 가장 크거나 작지는 않으므로 실제 값은 그 사이에 있습니다. 라벨 값을 찾지 못한 물은 넣지 않았습니다.</p>
<p>값은 생수 라벨을 모아 둔 물디비와 판매처 고지를 모은 노써치에서 옮겼고, 삼다수는 위키백과, 백산수는 농심 누리집과도 맞춰 보았습니다. 같은 수원지의 값이 서로 다르면 더 넓은 범위로 적었습니다. 스파클처럼 수원지가 많은 물은 여기 없는 수원지가 더 있을 수 있습니다.</p>
{table([(s["place"] if b["by"] == "제품" else b["name"] + (" " + s["place"] if len(b["src"]) > 1 else ""), s) for b in bottles for s in b["src"]], "생수")}
<h2>물자국</h2><p>실제로 물을 말려 찍은 사진이 아닙니다. 네 가지의 합을 점의 수로 바꿔 그린 그림입니다. 점 하나가 0.1mg이고, 물방울 가장자리에 많이 남는 모양은 커피 자국이 둥글게 마르는 방식을 따랐습니다.</p>
<h2>세지 못한 것</h2><p>규소(실리카)는 백산수가 내세우는 성분이지만 서울시 171개 항목에 없어 수돗물과 견줄 수 없습니다. 탄산수소염은 생수 라벨에 없고, 불소는 양쪽에 있지만 많아야 1mg 안팎이라 뺐습니다. 그래서 ‘미네랄이 적다’가 아니라 ‘네 가지의 합이 적다’로 읽어 주세요.</p>
<h2>AI가 말한 경도</h2><p>답변 원문에서 ‘경도’ 뒤에 나온 숫자를 그대로 옮겨 서울시가 잰 경도와 견줍니다. 지금까지 {len(genrank.get("claims", []))}건이고, 새 주를 받을 때마다 쌓입니다. 경도는 칼슘과 마그네슘을 탄산칼슘의 양으로 바꿔 더한 값이라 규소와는 상관이 없습니다.</p>
<h2>세 잔 가리기</h2><p>다른 한 잔을 찍어서 맞힐 확률은 3분의 1입니다. 세 번 모두 맞힐 확률은 27분의 1(3.7%), 두 번 이상은 27분의 7(26%)입니다. 그래서 세 번 다 맞혔을 때만 구별했다고 적습니다.</p>
<h2>수돗물 값</h2><p>서울 가정용 1톤에 상수도 {t["water"]}원, 하수도 {t["sewage"]}원({t["year"]}년), 물이용부담금 {t["levy"]}원으로 모두 {t["water"] + t["sewage"] + t["levy"]:,}원입니다. 2리터면 {(t["water"] + t["sewage"] + t["levy"]) / 500:.1f}원입니다. 달마다 내는 기본요금은 뺐습니다. <a href="{t["source"]}">서울시 요금표</a></p>
<h2>적지 않은 것</h2><p>몸에 좋은지는 말하지 않습니다. 분유나 약처럼 물을 가려야 할 때는 의사나 약사에게 물어보세요.</p></section>"""
    urls.append(page("how/", "자료와 계산: 어디서 온 숫자인지 | 물 세 잔", "AI 답변은 GenRank.com, 수돗물은 서울아리수본부 171항목 검사, 생수는 라벨 값입니다. 더한 방법과 빠진 것을 적었습니다.", body, "home", None, "../"))

    lost = '<section class="one"><h1>여기에는 물이 없습니다</h1><p>주소가 바뀌었거나 잘못 적혔습니다.</p><a class="go" href="./">첫 화면으로</a></section>'
    page("404.html", "없는 주소 | 물 세 잔", "주소를 다시 확인해 주세요.", lost, "home", None, SITE)
    stamp = datetime.date.today().isoformat()
    (DIST / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{u}</loc><lastmod>{stamp}</lastmod></url>" for u in urls) + "</urlset>\n", encoding="utf-8")
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n", encoding="utf-8")
    (DIST / ".nojekyll").write_text("")
    return urls


if __name__ == "__main__":
    print(len(build()), "쪽을 만들었습니다.")
