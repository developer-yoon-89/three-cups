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


def main():
    bottles = json.loads((ROOT / "data/bottles.json").read_text(encoding="utf-8"))["bottles"]
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"questions": []}
    have = {q["slug"]: q for q in old["questions"]}
    try:
        week = genrank.latest_edition()
    except genrank.QuotaExceeded as err:
        saved = sorted(p.name for p in genrank.CACHE.glob("20??-??-??"))
        if not saved:
            raise SystemExit(f"오늘 한도가 찼고 저장된 주도 없습니다. {err}")
        week = saved[-1]
        print("오늘 한도가 차서 저장해 둔 주로 만듭니다:", week)
    listed = genrank.get(f"/categories/{CATEGORY}/questions", week)["questions"]
    waiting = []
    for q in listed:
        try:
            body = genrank.get(f"/questions/{q['slug']}/results", week, week=week)
        except genrank.QuotaExceeded:
            waiting.append(q["text"])
            continue
        if body and body.get("responses"):
            have[q["slug"]] = read(body, bottles)
    order = [q["slug"] for q in listed]
    data = {"category": CATEGORY, "week": week, "waiting": waiting,
            "questions": [have[s] for s in order if s in have]}
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(week, len(data["questions"]), "개 질문, 못 받은 질문", waiting)


if __name__ == "__main__":
    main()
