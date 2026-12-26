//! A Graft host in Tauri (Graft docs/design/01 §10.2): the graft plugin serves the apps, each on an origin of its own,
//! and keeps their storage on disk; the page (src/main.ts) installs two apps, checks them and reports here. A library
//! with a mobile entry point, so that it also builds for Android and iOS; main.rs runs it on desktops.

#[tauri::command]
fn report(app: tauri::AppHandle, json: String) {
    println!("GRAFT_TAURI_REPORT {json}");
    // iOS apps do not quit on their own (tao panics when asked to): tauri/mobile.sh terminates it.
    #[cfg(not(target_os = "ios"))]
    app.exit(0);
    #[cfg(target_os = "ios")]
    let _ = app;
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_graft::init())
        .invoke_handler(tauri::generate_handler![report])
        .run(tauri::generate_context!())
        .expect("running the Tauri application");
}
