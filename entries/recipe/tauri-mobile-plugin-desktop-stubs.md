---
name: tauri-mobile-plugin-desktop-stubs
kind: recipe
summary: Local Tauri plugin calling run_mobile_plugin on Android/iOS and harmless stubs on desktop.
use_when: Native mobile API from a web UI while desktop builds still compile.
tags: [tauri, plugin, kotlin, swift, capabilities, cfg]
status: seen-in-use
checked: 2026-12-01
source: https://v2.tauri.app/develop/plugins/develop-mobile/
---
- Android `ContentProvider` initialises Firebase from SharedPreferences at process start (FCM with runtime config, no `google-services.json`). Check `app.config().plugins` for `"updater"` before registering (it aborts startup without config); desktop-updater capability limited by `platforms`; opener capability uses a URL allow-list; an iOS project template (XcodeGen) override sets the XcodeGen template with per-configuration APNs `aps-environment`; `tauri-plugin-single-instance` focuses the main window. See [[push-notifications-providers]].

## Example

```rust
#[cfg(any(target_os = "android", target_os = "ios"))]
use tauri::Manager;
use tauri::{plugin::{Builder, TauriPlugin}, Runtime};

#[cfg(any(target_os = "android", target_os = "ios"))]
struct Native<R: Runtime>(tauri::plugin::PluginHandle<R>);

#[tauri::command]
async fn pending<R: Runtime>(app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        app.state::<Native<R>>().0
            .run_mobile_plugin("pending", serde_json::json!({}))
            .map_err(|e| e.to_string())
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let _ = app;
        Ok(serde_json::json!({ "url": null })) // harmless desktop stub
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("native")
        .invoke_handler(tauri::generate_handler![pending])
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            let handle = api.register_android_plugin("com.example.native", "NativePlugin")?;
            #[cfg(target_os = "ios")]
            let handle = api.register_ios_plugin(init_plugin_native)?;
            #[cfg(any(target_os = "android", target_os = "ios"))]
            app.manage(Native(handle));
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            let _ = (app, api);
            Ok(())
        })
        .build()
}

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_native);
```
