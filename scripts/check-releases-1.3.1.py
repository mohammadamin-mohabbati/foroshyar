#!/usr/bin/env python3
"""فهرست تگ‌ها و فایل‌های منتشرشده روی هر دو مخزن (بدون چاپ توکن)"""
import json
import re
import subprocess
import sys
import urllib.request

def token_from_git():
    url = subprocess.run(["git", "remote", "get-url", "origin"], capture_output=True, text=True,
                         cwd="/home/z/my-project").stdout.strip()
    m = re.search(r"://([^:]+):([^@]+)@", url)
    return (m.group(2) if m else None), url

def main():
    tok, url = token_from_git()
    if not tok:
        print("no token in remote"); sys.exit(1)
    private = re.sub(r"https://[^@]+@", "https://", url).replace(".git", "")
    m = re.search(r"github.com[:/](.+?)/(.+?)(\.git)?$", url)
    owner, name = m.group(1), m.group(2)
    repos = [(owner, name), (owner, name + "-public" if not name.endswith("public") else name)]
    # عمومی = foroshyar per session history
    repos = [(owner, name)]
    if "forosh-yar" in name:
        repos.append((owner, "foroshyar"))
    hdr = {"Authorization": f"Bearer {tok}", "Accept": "application/vnd.github+json", "User-Agent": "fy-check"}
    for ow, repo in repos:
        api = f"https://api.github.com/repos/{ow}/{repo}/releases"
        try:
            req = urllib.request.Request(api, headers=hdr)
            with urllib.request.urlopen(req, timeout=30) as r:
                rels = json.load(r)
        except Exception as e:
            print(f"{ow}/{repo}: ERROR {e}")
            continue
        print(f"== {ow}/{repo} ==")
        for rel in rels:
            print(f"  tag={rel['tag_name']} name={rel['name']!r} draft={rel['draft']}")
            for a in rel["assets"]:
                print(f"    - {a['name']}  {a['size']/1e6:.1f} MB  dl={a['download_count']}")

if __name__ == "__main__":
    main()
