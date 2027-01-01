#!/usr/bin/env python3
"""Ask GenRank for the newest week of the bottled-water questions and keep what the pages use.

Endpoints: /runs, /categories/products-food-water/questions, /questions/{slug}/results
A question that cannot be read today keeps its last saved week.
"""
import json
import re

import genrank

ROOT = genrank.ROOT
OUT = ROOT / "data/genrank.json"
CATEGORY = "products-food-water"


def clean(line):
    line = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", line)
    line = re.sub(r"[*_`#>|]+", "", line)
    line = re.sub(r"\s*\[\d+(?:\s*,\s*\d+)*\]", "", line)  # footnote numbers
    return re.sub(r"\s+", " ", re.sub(r"^(?:[\s\-•·]+|\d+[.)]\s+)+", "", line)).strip()


def quote(text, words, limit=170):
    """The first line of the answer that says one of the words, whole sentences only."""
    lines = [line for line in map(clean, text.split("\n")) if line]
    for word in words:
        for at, line in enumerate(lines):
            if word not in line:
                continue
            after = lines[at + 1] if at + 1 < len(lines) else ""
            if len(line) < 46 and not re.search(r"\d{2}|[.다요]$", line) and re.search(r"[.다요]$", after):
                line = f"{line.rstrip(':')}: {after}"  # a heading: the words about it come next
            if len(line) < len(word) + 8:
                continue
            if len(line) <= limit:
                return line
            parts = re.split(r"(?<=[.!?다])\s+", line)
            kept = ""
            for part in parts[next(i for i, p in enumerate(parts) if word in p):]:
                if kept and len(kept) + len(part) > limit:
                    break
                kept = f"{kept} {part}".strip()
            return kept if len(kept) <= limit * 1.5 else kept[:limit].rstrip() + "…"
    return None


def hardness(text):
    """[least, most] of a hardness the answer put in figures ('경도가 47~52 수준'), or None."""
    found = re.search(r"경도[가는은도]?\s*\(?(?:약\s*)?(\d{1,3}(?:\.\d+)?)(?:\s*[~∼–-]\s*(\d{1,3}(?:\.\d+)?))?", text or "")
    return [float(found[1]), float(found[2] or found[1])] if found else None


def figures(question):
    """Answers that gave a hardness. These are kept week after week, so the log grows."""
    return [{"bottle": bottle, "hard": hardness(text), "text": text, "ai": a["ai"], "date": a["date"], "slug": question["slug"], "asked": question["text"]}
            for a in question["answers"] for bottle, text in a["bottles"].items() if hardness(text)]


def keep(old, new):
    seen = {(c["bottle"], c["ai"], c["date"], c["slug"]): c for c in old + new}
    return sorted(seen.values(), key=lambda c: (c["date"], c["bottle"]), reverse=True)


def read(body, bottles):
    """One question's week, cut down to who named which water and in what words."""
    names = {m["model_id"]: m["name"] for m in body["models"]}
    by_name = {call: b for b in bottles for call in b["call"]}
    entity = {e["id"]: e["name"] for e in body["entities"]}
    calls, trials = {}, {}
    for cell in body["cells_4w"]["cells"]:
        name = entity.get(cell["entity_id"])
        trials[cell["model_id"]] = max(trials.get(cell["model_id"], 0), cell["trials"])
        calls[name] = calls.get(name, 0) + cell["mentions"]
    answers = []
    for r in body["responses"]:
        if r["status"] != "ok" or not r.get("response_text"):
            continue
        text, named = r["response_text"], {}
        for e in r["entities"]:
            bottle = by_name.get(e["name"])
            if e["role"] == "answer" and bottle and bottle["id"] not in named:
                named[bottle["id"]] = quote(text, bottle["words"])
        answers.append({"ai": names.get(r["model_id"], r["model_id"]), "date": r["measured_at"][:10], "tap": text.count("수돗물"),
                        "names": [e["name"] for e in r["entities"] if e["role"] == "answer"], "bottles": named})
    counted = {}
    for b in bottles:
        # The label-free twin is counted apart by GenRank, so the larger one is a floor, never a sum.
        hits = [calls.get(c, 0) for c in b["call"]]
        if max(hits):
            counted[b["id"]] = max(hits)
    known = {c for b in bottles for c in b["call"]}
    return {"slug": body["question"]["slug"], "text": body["question"]["text"], "week": body["week_start"],
            "from": body["cells_4w"]["from_week"], "asked": sum(trials.values()), "ais": len(trials), "called": counted, "answers": answers,
            "unlabeled": sorted((n for n, c in calls.items() if c > 1 and n and n not in known), key=lambda n: (-calls[n], n))[:14]}


def write(data):
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(data["week"], len(data["questions"]), "개 질문, 못 받은 질문", data["waiting"], data["problem"] or "")


def main():
    """Whatever goes wrong, the last saved week stays and the pages say what is missing and why."""
    bottles = json.loads((ROOT / "data/bottles.json").read_text(encoding="utf-8"))["bottles"]
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"week": None, "waiting": [], "questions": []}
    have, problem, waiting = {q["slug"]: q for q in old["questions"]}, None, []
    why = lambda err: "quota" if isinstance(err, genrank.QuotaExceeded) else "error"
    try:
        week = genrank.latest_edition()
    except (RuntimeError, OSError) as err:
        problem = why(err)
        week = max([p.name for p in genrank.CACHE.glob("20??-??-??")] + [old["week"] or ""])
        print("새 주를 확인하지 못해 저장해 둔 주로 만듭니다:", week, str(err)[:120])
    try:
        listed = genrank.get(f"/categories/{CATEGORY}/questions", week)["questions"]
    except (RuntimeError, OSError) as err:
        if not old["questions"]:
            raise
        return write({**old, "problem": why(err)})
    for q in listed:
        try:
            body = genrank.get(f"/questions/{q['slug']}/results", week, week=week)
        except (RuntimeError, OSError) as err:
            problem = why(err)
            waiting.append(q["text"])
            if problem == "error" and len(waiting) > 2:  # down, not one bad question
                break
            continue
        if body and body.get("responses"):
            have[q["slug"]] = read(body, bottles)
    questions = [have[q["slug"]] for q in listed if q["slug"] in have]
    write({"category": CATEGORY, "week": week, "problem": problem, "waiting": waiting, "questions": questions,
           "claims": keep(old.get("claims", []), [c for q in questions for c in figures(q)])})


if __name__ == "__main__":
    main()
