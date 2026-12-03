---
name: expo-eas-ota
kind: framework
summary: Expo Router apps with EAS build profiles and OTA updates by channel.
use_when: Build and ship an Android app (APK/AAB) and OTA updates with Expo.
tags: [expo, eas, ota, apk, aab, play-store, expo-updates, react-native]
status: seen-in-use
checked: 2026-12-01
source: https://docs.expo.dev/eas/
---
- Profiles: development, preview (APK, `gradleCommand :app:assembleRelease`), production (AAB, `:app:bundleRelease`, `autoIncrement`); `appVersionSource: remote`.
- `runtimeVersion` is a manual string: bump it when native code changes. `updates.requestHeaders` sets `expo-channel-name: production`.
- Packages: `expo-updates`, `eas-cli`, `expo-dev-client`, `expo-build-properties`; common UI stack expo-router, zustand, reanimated, bottom-sheet.
- Never commit store service-account keys; keep them in EAS secrets.

## Example

```json
{
  "cli": { "version": ">= 12.5.3", "appVersionSource": "remote" },
  "build": {
    "development": { "developmentClient": true, "distribution": "internal", "channel": "development" },
    "preview": {
      "android": { "buildType": "apk", "gradleCommand": ":app:assembleRelease" },
      "channel": "preview"
    },
    "production": {
      "android": { "buildType": "app-bundle", "gradleCommand": ":app:bundleRelease" },
      "autoIncrement": true,
      "channel": "production"
    }
  },
  "submit": { "production": {} }
}
```

Publish an OTA update (JS only, same `runtimeVersion`): `eas update --channel production --message "fix"`.
