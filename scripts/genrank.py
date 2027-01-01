"""Small GenRank API client: one saved file per request, paced under the limit.

The key is read from GENRANK_API_KEY or ~/.config/genrank/api-key and is never
written anywhere. A response already saved for the same edition is not asked for
again, so a stopped run continues where it left off.
"""
import json
import os
import pathlib
import re
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://www.genrank.com/api/v2"
ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = pathlib.Path(os.environ.get("GENRANK_CACHE", ROOT / "cache"))
PACE = float(os.environ.get("GENRANK_PACE", "2.1"))  # seconds between requests: 30 a minute


class QuotaExceeded(RuntimeError):
    """The day or the month is used up. What is saved stays usable."""


def api_key():
    key = os.environ.get("GENRANK_API_KEY", "").strip()
    if not key:
        path = pathlib.Path.home() / ".config/genrank/api-key"
        key = path.read_text().strip() if path.exists() else ""
    if not key:
        raise SystemExit("GENRANK_API_KEY가 없습니다.")
    return key


def cache_path(edition, path, params):
    query = urllib.parse.urlencode(sorted(params.items()))
    name = re.sub(r"[^\w.=-]+", "_", f"{path}_{query}".strip("/"))
    return CACHE / edition / f"{name[:180]}.json"


_last = [0.0]


def get(path, edition, **params):
    saved = cache_path(edition, path, params)
    if saved.exists():
        return json.loads(saved.read_text(encoding="utf-8"))
    url = f"{BASE}{urllib.parse.quote(path)}?" + urllib.parse.urlencode({"language": "ko", **params})
    for attempt in range(4):
        time.sleep(max(0.0, _last[0] + PACE - time.monotonic()))
        _last[0] = time.monotonic()
        try:
            request = urllib.request.Request(url, headers={"Authorization": f"Bearer {api_key()}"})
            with urllib.request.urlopen(request, timeout=30) as response:
                body = json.load(response)
            break
        except urllib.error.HTTPError as err:
            text = err.read().decode("utf-8", "replace")
            if err.code == 429 and "QUOTA" in text:
                raise QuotaExceeded(text[:200]) from None
            if err.code == 404:
                return None
            if err.code not in (429, 500, 502, 503) or attempt == 3:
                raise RuntimeError(f"{path}: HTTP {err.code} {text[:200]}") from None
            time.sleep(min(60, int(err.headers.get("Retry-After") or 5 * (attempt + 1))))
        except (urllib.error.URLError, TimeoutError):
            if attempt == 3:
                raise
            time.sleep(5 * (attempt + 1))
    saved.parent.mkdir(parents=True, exist_ok=True)
    saved.write_text(json.dumps(body, ensure_ascii=False), encoding="utf-8")
    return body


def latest_edition():
    """The newest week whose measurement is finished. Always asked fresh."""
    CACHE.mkdir(parents=True, exist_ok=True)
    stale = cache_path("runs", "/runs", {})
    stale.unlink(missing_ok=True)
    runs = get("/runs", "runs")["runs"]
    return max(r["week_start"] for r in runs if r["status"] == "completed")
