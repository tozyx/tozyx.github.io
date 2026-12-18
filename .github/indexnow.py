from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import json
import sys
import xml.etree.ElementTree as ET

HOST = "tozyx.github.io"
ROOT = f"https://{HOST}/"
PROJECT = ROOT + "GenshinPianoPage/"
KEY = "64962f3acbca4a128de2a47c8a10fba7"
STATE = Path(".indexnow/state.json")


def read(url):
    with urlopen(url, timeout=25) as response:
        return response.read()


def fingerprint(url):
    try:
        return sha256(read(url)).hexdigest()
    except HTTPError as error:
        if error.code in (404, 410):
            return None
        raise


def main():
    key_url = ROOT + KEY + ".txt"
    if read(key_url).decode().strip() != KEY:
        raise ValueError("Invalid deployed key")
    sitemap = ET.fromstring(read(PROJECT + "sitemap.xml"))
    pages = {node.text.strip() for node in sitemap.findall("{*}url/{*}loc")}
    if PROJECT not in pages or any(not url.startswith(PROJECT) for url in pages):
        raise ValueError("Unexpected sitemap contents")
    pages.update(ROOT + path.parent.as_posix() + "/" for path in Path(".").glob("*/**/index.html")
                 if not path.parts[0].startswith("."))
    pages.add(ROOT)
    previous = json.loads(STATE.read_text()) if STATE.exists() else {}
    # Recheck vanished entries so sitemap omissions alone never signal deletion.
    urls = sorted(pages.union(previous))
    with ThreadPoolExecutor(max_workers=4) as pool:
        current = dict(zip(urls, pool.map(fingerprint, urls)))
    if any(current[url] is None for url in pages):
        raise ValueError("A published route is unavailable. Retry after deployment.")
    changed = [url for url in urls if current[url] != previous.get(url)]
    print(f"Checked {len(urls)} URLs, {len(changed)} changes", flush=True)
    if not changed or "--dry-run" in sys.argv:
        return
    payload = dict(host=HOST, key=KEY, keyLocation=key_url, urlList=changed)
    request = Request("https://api.indexnow.org/indexnow", json.dumps(payload).encode(),
                      {"Content-Type": "application/json; charset=utf-8"})
    with urlopen(request, timeout=30) as response:
        print("IndexNow HTTP", response.status)
        if response.status not in (200, 202):
            raise RuntimeError("Unexpected IndexNow response")
    STATE.parent.mkdir(exist_ok=True)
    STATE.write_text(json.dumps({u: h for u, h in current.items() if h}, sort_keys=True))


if __name__ == "__main__":
    main()
