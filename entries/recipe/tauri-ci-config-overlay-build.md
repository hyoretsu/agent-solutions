---
name: tauri-ci-config-overlay-build
kind: recipe
summary: One CI script builds Tauri desktop, Android and iOS using a temporary --config overlay for version, updater endpoints and build numbers.
use_when: Tauri beta/stable channels with optional signing and Play upload without editing tauri.conf.json.
tags: [tauri, ci, cargo-xwin, google-play, versioncode, build-nativo]
status: seen-in-use
checked: 2026-12-01
source: https://v2.tauri.app/reference/cli/
---
- Windows cross-compiled on Linux with `cargo-xwin`, NSIS only (Windows runners cost 2x). Android `versionCode = 100_000_000 + run_number*100 + attempt` (max 99 attempts, Play limit 2.1B). iOS marketing version uses the base version (App Store rejects prerelease). Signing optional: missing secrets give a debug APK or unsigned simulator build; partial iOS secrets scrubbed. Workflow patches `compileSdk`/`targetSdk`/AGP/Gradle wrapper in generated Gradle files.
- A `metadata.json` (`storeSHA256`, commit, version) is verified before Play upload; stable release goes through a draft (all-or-nothing); a build-URL check rejects localhost `VITE_API_URL` before Vite inlines it; matrix `max-parallel` 5. Env names `ANDROID_KEYSTORE_BASE64`, `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_UPDATER_PUBKEY`, `IOS_SIGNING_ENABLED`, `GOOGLE_PLAY_ENABLED`, `PLAY_SERVICE_ACCOUNT_JSON`. See [[ghcr-image-promotion-cd]], [[tauri]].

## Example

```python
import json, os, subprocess, tempfile

base_version = os.environ["APP_VERSION"]          # e.g. 1.4.0
run = int(os.environ["GITHUB_RUN_NUMBER"])
attempt = int(os.environ.get("GITHUB_RUN_ATTEMPT", "1"))
if attempt > 99:
    raise ValueError("too many attempts for versionCode scheme")
build_number = 100_000_000 + run * 100 + attempt   # Play limit 2.1B

overlay = {
    "version": base_version,
    "bundle": {
        "android": {"versionCode": build_number},
        "windows": {"nsis": {}},
    },
    "plugins": {
        "updater": {
            "pubkey": os.environ["TAURI_UPDATER_PUBKEY"],
            "endpoints": [
                f"{os.environ['CDN_URL']}/updates/app/latest.json",
                "https://example.com/releases/latest.json",
            ],
        }
    },
}
with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
    json.dump(overlay, f)
    config = f.name

def tauri(*args):
    subprocess.run(["bunx", "tauri", *args], check=True)

target = os.environ["TARGET"]
if target == "android":
    tauri("android", "build", "--apk", "--aab", "--ci", "--config", config)
elif target == "ios":
    tauri("ios", "build", "--ci", "--target", "aarch64-sim", "--no-sign", "--config", config)
else:
    tauri("build", "--ci", "--config", config)
```
