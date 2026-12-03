---
name: tauri-updater-cdn-mirror
kind: recipe
summary: Mirror Tauri updater payloads and latest.json to an S3-compatible bucket.
use_when: Installed apps of a private repo cannot read GitHub release assets.
tags: [tauri-updater, s3, r2, cdn, latest-json]
status: seen-in-use
checked: 2026-12-01
source: https://v2.tauri.app/plugin/updater/
---
- `latest.json` uploaded last with `cache-control: no-cache`; payload URLs inside rewritten to the CDN; layout `updates/<variant>/<version>/` and `updates/<variant>/beta/latest.json`; stable also overwrites the beta manifest; updater endpoints try CDN first, then GitHub. Beta payloads accumulate: add a lifecycle rule. Skipped if S3 vars missing (`continue-on-error`). Env `S3_BUCKET`, `S3_ENDPOINT`, `S3_PREFIX`, `CDN_URL`.

## Example

```python
import json, os, subprocess
from pathlib import Path

required = ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "CDN_URL", "S3_BUCKET", "S3_ENDPOINT"]
if any(not os.environ.get(n) for n in required):
    raise SystemExit(0)  # skipped when not configured

assets = Path("release-assets")
cdn = os.environ["CDN_URL"].rstrip("/")
beta = os.environ.get("CHANNEL", "stable") == "beta"
prefix = os.environ.get("S3_PREFIX", "").strip("/")
bucket = f"s3://{os.environ['S3_BUCKET']}/" + (f"{prefix}/" if prefix else "")

def upload(src: Path, key: str, *extra: str):
    subprocess.run(["aws", "s3", "cp", str(src), bucket + key,
                    "--endpoint-url", os.environ["S3_ENDPOINT"], *extra], check=True)

for mf in sorted(assets.glob("updater-*.json")):
    variant = mf.stem.removeprefix("updater-")
    manifest = json.loads(mf.read_text())
    root = f"updates/{variant}" + ("/beta" if beta else "")
    folder = f"{root}/{manifest['version']}"
    for platform in manifest["platforms"].values():
        payload = platform["url"].rsplit("/", 1)[-1]
        upload(assets / payload, f"{folder}/{payload}")
        platform["url"] = f"{cdn}/{folder}/{payload}"
    out = Path(os.environ["RUNNER_TEMP"]) / mf.name
    out.write_text(json.dumps(manifest, indent=2))
    keys = [f"{root}/latest.json"] + ([] if beta else [f"updates/{variant}/beta/latest.json"])
    for key in keys:  # manifest last: clients never see missing files
        upload(out, key, "--content-type", "application/json", "--cache-control", "no-cache")
```
