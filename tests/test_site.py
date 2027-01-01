import json
import pathlib
import re
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_site  # noqa: E402
import refresh  # noqa: E402

KEYS = ("ca", "mg", "k", "na")


class Site(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.urls = build_site.build()
        cls.pages = {p.relative_to(build_site.DIST).as_posix(): p.read_text(encoding="utf-8") for p in build_site.DIST.rglob("*.html")}
        cls.tap, cls.bottles, cls.genrank = (build_site.load(n + ".json") for n in ("tap", "bottles", "genrank"))

    def test_one_report_is_never_used_for_two_places(self):
        seen = {}
        for g in self.tap["gu"]:
            values = tuple(g[k] for k in KEYS) + (g["hard"],)
            self.assertNotIn(values, seen, f"{g['name']}, {seen.get(values)}")
            seen[values] = g["name"]
            self.assertTrue(g["source"].endswith(f"_{g['date'][:4]}.pdf"), g["name"])
        self.assertEqual(len(seen), 25)

    def test_tap_values_agree_with_measured_hardness(self):
        # Hardness is measured apart from calcium and magnesium, so it catches a mistyped value.
        for g in self.tap["gu"]:
            self.assertAlmostEqual(2.497 * g["ca"] + 4.118 * g["mg"], g["hard"], delta=7, msg=g["name"])

    def test_labels_run_from_least_to_most(self):
        for b in self.bottles["bottles"]:
            self.assertTrue(b["from"] and all(x["url"].startswith("https://") for x in b["from"]), b["name"])
            for s in b["src"]:
                for k in KEYS:
                    self.assertLessEqual(s[k][0], s[k][1], (b["name"], k))

    def test_headline_claims_hold(self):
        low = min(build_site.total(g)[0] for g in self.tap["gu"])
        under = {b["name"] for b in self.bottles["bottles"] if sum(max(s[k][1] for s in b["src"]) for k in KEYS) < low}
        for b in self.bottles["bottles"]:
            page = self.pages[f"water/{b['id']}/index.html"]
            (self.assertIn if b["name"] in under else self.assertNotIn)("서울 25개 구 어느 수돗물보다 적습니다", page, b["name"])
        a, b = (sum(s[k][i] for k in KEYS) for s, i in zip(next(x for x in self.bottles["bottles"] if x["id"] == "seoksu")["src"], (1, 0)))
        self.assertGreater(b, 1.7 * a)

    def test_hardness_an_ai_gave_is_in_its_own_words(self):
        self.assertEqual(refresh.hardness("경도가 47~52 수준이라"), [47, 52])
        self.assertEqual(refresh.hardness("pH 7.2, 경도 97mg/L임"), [97, 97])
        self.assertEqual(refresh.hardness("칼슘 함량과 경도(약 270~300mg/L 수준)가 매우 높은"), [270, 300])
        self.assertIn("넘지 않습니다", build_site.beats({"hard": [270, 300], "text": ""}, self.tap["gu"]))
        self.assertIsNone(refresh.hardness("경도가 낮은 연수라 가볍습니다. 2리터 6병"))
        for c in self.genrank["claims"]:
            self.assertEqual(refresh.hardness(c["text"]), c["hard"])
            self.assertIn(build_site.esc(build_site.claimed(c)), build_site.esc(c["text"]))
        again = refresh.keep(self.genrank["claims"], self.genrank["claims"])
        self.assertEqual(len(again), len(self.genrank["claims"]))

    def test_front_page_scale_agrees_with_the_tap_table(self):
        front, claim = self.pages["index.html"], self.genrank["claims"][0]
        if 'id="scale"' not in front:
            return
        softest = min(g["hard"] for g in self.tap["gu"])
        self.assertLess(claim["hard"][1], softest)
        self.assertIn("25개 구 모두 더 풍부합니다", front)
        xs = {m[1]: float(m[2]) for m in re.finditer(r'<g data-gu="(\w+)" data-x="([\d.]+)"', front)}
        self.assertEqual(len(xs), 25)
        order = sorted(self.tap["gu"], key=lambda g: g["hard"])
        self.assertEqual([xs[g["id"]] for g in order], sorted(xs.values()))

    def test_four_minerals_are_never_called_everything_left(self):
        for g in self.tap["gu"]:  # what a dried litre really leaves is measured apart, and is far more
            self.assertGreater(g["dry"], 2 * build_site.total(g)[0], g["name"])
            self.assertIn(f"{g['dry']}mg이었습니다", self.pages[f"gu/{g['id']}/index.html"])
        for name, page in self.pages.items():
            self.assertNotRegex(page, r"마르면|마른 자국|이 남습니다", name)

    def test_every_page_has_its_own_words_and_picture(self):
        titles, words = set(), set()
        for name, page in self.pages.items():
            title, desc = re.search(r"<title>(.+?)</title>", page)[1], re.search(r'name="description" content="([^"]+)"', page)[1]
            self.assertNotIn(title, titles)
            self.assertNotIn(desc, words)
            titles.add(title)
            words.add(desc)
            card = re.search(r'og:image" content="[^"]+/og/([^"]+)"', page)[1]
            self.assertTrue((build_site.DIST / "og" / card).exists(), card)
            self.assertEqual(page.count("<h1"), 1, name)
        self.assertEqual(len(self.urls), len(self.pages) - 1)

    def test_links_lead_somewhere(self):
        for name, page in self.pages.items():
            for link in re.findall(r'(?:href|src)="([^"#?]+)', re.sub(r"<script type=\"application.*?</script>", "", page, flags=re.S)):
                if re.match(r"https?:|mailto:", link):
                    continue
                target = (build_site.DIST / name).parent / link
                self.assertTrue((target / "index.html").exists() or target.is_file(), f"{name} -> {link}")

    def test_genrank_facts_carry_a_link_and_a_week(self):
        for q in self.genrank["questions"]:
            page = self.pages[f"ask/{q['slug']}/index.html"]
            self.assertIn(f"https://www.genrank.com/ko-kr/q/{q['slug']}", page)
            self.assertIn(build_site.day(q["week"]), page)
            self.assertLessEqual(max(q["called"].values()), q["asked"])

    def test_page_says_what_the_api_did_not_give(self):
        saved = {**self.genrank, "waiting": [], "problem": None}
        self.assertEqual(build_site.state(saved), "")
        self.assertIn("응답하지 않아 새 주를 확인하지 못했습니다", build_site.state({**saved, "problem": "error"}))
        self.assertIn("가운데 2개의 답은", build_site.state({**saved, "problem": "quota", "waiting": ["가", "나"]}))

    def test_no_key_and_no_unfinished_text(self):
        for path in [*build_site.DIST.rglob("*"), *(ROOT / "data").glob("*"), *(ROOT / "scripts").glob("*.py")]:
            if path.suffix in {".html", ".js", ".json", ".py", ".css"}:
                text = path.read_text(encoding="utf-8")
                self.assertNotRegex(text, r"gr_(?:live|test)?_?[A-Za-z0-9]{20,}|Bearer [A-Za-z0-9]{16,}", path.name)
                if path.suffix == ".html":
                    self.assertNotRegex(text, r"undefined|None|NaN|\{[a-z_]+\}|TODO", path.name)

    def test_page_opens_without_any_answers(self):
        real, build_site.load = build_site.load, lambda n: {**real(n), **({"questions": [], "waiting": ["물맛 좋은 생수"], "problem": "quota"} if n == "genrank.json" else {})}
        try:
            build_site.build()
            front = (build_site.DIST / "index.html").read_text(encoding="utf-8")
            self.assertIn("아직 받지 못했습니다", front)
            self.assertIn("하루 한도가 차서 생수 질문 1개 가운데 1개", front)
        finally:
            build_site.load = real
            build_site.build()


if __name__ == "__main__":
    unittest.main()
