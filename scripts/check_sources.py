import json
import time
import pathlib
import datetime
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC_FILE = ROOT / "config" / "sources.json"
STATUS_FILE = ROOT / "STATUS.md"


def test_site(site):
    site = dict(site)
    url = site.get("url", "")
    if site.get("kind") == "config" or not url.startswith("http"):
        site.update(ok=None, latencyMs=None, note="relative config skipped")
        return site

    sep = "&" if "?" in url else "?"
    target = f"{url}{sep}ac=list&limit=1"
    req = urllib.request.Request(target, headers={"User-Agent": "Mozilla/5.0"})
    start = time.time()
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            raw = r.read()
        data = json.loads(raw.decode("utf-8", "ignore"))
        site["ok"] = data.get("code") == 1 and isinstance(data.get("list"), list)
        site["latencyMs"] = int((time.time() - start) * 1000)
        site["note"] = ""
    except Exception as e:
        site["ok"] = False
        site["latencyMs"] = int((time.time() - start) * 1000)
        site["note"] = str(e)[:180]
    return site


def main():
    cfg = json.loads(SRC_FILE.read_text(encoding="utf-8"))
    sites = cfg.get("sites", [])
    with ThreadPoolExecutor(max_workers=8) as pool:
        checked = list(pool.map(test_site, sites))

    checked.sort(key=lambda x: (x.get("ok") is not True, x.get("latencyMs") or 999999))

    out = {
        "updatedAt": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "sites": checked,
    }
    SRC_FILE.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    lines = [
        "# 影视源巡检状态",
        "",
        f"更新时间：{out['updatedAt']}",
        "",
        "| 名称 | 状态 | 延迟 | 备注 |",
        "|---|---|---:|---|",
    ]
    for s in checked:
        mark = "✅" if s.get("ok") is True else ("⏭" if s.get("ok") is None else "❌")
        lines.append(
            f"| {s.get('name','')} | {mark} | {s.get('latencyMs') or '-'} ms | {s.get('note','')} |"
        )
    STATUS_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
