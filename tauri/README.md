# Graft host in Tauri

A Tauri 2 application that is a Graft host (Graft docs/design/01 §10.2): createHost with the graft:// runtime and storage
on disk from @graftweb/host-tauri, and the Rust plugin tauri-plugin-graft. Three apps are installed from files: one keeps
a run counter in its storage domain and exposes a method; the other calls that method through the host; the third is
bound to a path of the host page (route binding, Graft docs/design/07). The page
checks the result, prints it on the Rust side and closes the window.

| Check | |
|---|---|
| graftOrigins | each app on an origin of its own: graft://<key> on macOS, iOS and Linux, http://graft.<key>.localhost on Windows and Android |
| ready | both apps connect over the host router and become ready |
| appToAppThroughHost | one app calls another through the host |
| storageKept | the counter survives a restart (run it twice: runs goes up) |
| contentsOnDisk | a 100 KB file the app writes is an object under <app data>/graft/objects |
| routeBinding | an app without the SDK, bound to the host's path /bound ("routing": { "bindable": true }): its push becomes the host URL, a host navigation reaches it, and the host's back reaches it as a traversal; the graft protocol inserts /__graft/history.js, which the frontend ships next to the SDK |

## Run

`tauri/run.sh` builds it and runs it twice (the second run must count one more), on macOS, Linux and Windows (Git
Bash). It needs Node.js 22 and Rust; on macOS the Xcode command line tools; on Linux the WebKitGTK development packages
(Ubuntu: libwebkit2gtk-4.1-dev libgtk-3-dev libsoup-3.0-dev) and, without a display, xvfb-run.

    tauri/run.sh                      # ends with GRAFT_TAURI_OK, or GRAFT_TAURI_FAILED and the reports
    GRAFT_TAURI_REPORT {"platform":"…","runs":1,…,"ok":true}

`GRAFT_SRC=../graft tauri/run.sh` uses a checkout of graftweb/graft instead: it builds it, bundles its packages, and
points the Rust dependency at its plugin. CI runs the script on Linux, macOS and Windows (`graft_ref` of a manual run
picks the graft branch).

By hand:

    npm install                           # at the repository root
    node tauri/build.mjs                  # the frontend into tauri/dist
    cd tauri/src-tauri
    cargo run                             # or: xvfb-run -a cargo run

The page uses @graftweb/host and @graftweb/host-tauri from npm. The Rust plugin is
[tauri-plugin-graft](https://crates.io/crates/tauri-plugin-graft) from crates.io, released with the npm packages; its
source and tests, which run the routing vectors the service worker shares, are in the Graft repository
(packages/host-tauri/tauri-plugin).

## Android and iOS

`tauri/mobile.sh android` and `tauri/mobile.sh ios` build the example for the Android emulator or the iOS Simulator,
run it twice on the one that is running and check both reports as run.sh does; `build` or `run` after the platform
does one half. CI runs both (.github/workflows/tauri-mobile.yml): Android in the emulator on Linux, iOS in the
Simulator on macOS.

    tauri/mobile.sh android                       # an emulator or device in adb devices; ANDROID_HOME, NDK_HOME, Java 17+
    tauri/mobile.sh ios                           # a booted simulator; Xcode and xcodegen, on an Apple Silicon Mac
    GRAFT_SRC=../graft tauri/mobile.sh android    # a checkout of graftweb/graft: its packages and its Rust plugin

The Tauri CLI is the npm package (`npm run tauri -- …` from this repository); the projects it generates under
src-tauri/gen call it back that way. The report is the Rust side's standard output: on Android logcat's
RustStdoutStderr tag (`adb logcat | grep GRAFT_TAURI_REPORT`), on iOS the simulator's log
(`xcrun simctl spawn booted log show --last 2m --predicate 'process CONTAINS "graft-tauri"'`). Apps are on
http://graft.<key>.localhost on Android, as on Windows, and on graft://<key> on iOS, as on macOS.

- Android sends a command's bytes as a JSON array (its WebView has no request bodies for Tauri's IPC), which
  tauri-plugin-graft accepts from 0.3.0 on; with 0.2.0 every app crashes with "expected raw bytes".
- iOS: the script builds the Rust library with cargo and the app with xcodebuild, unsigned: `tauri ios build` builds
  for the simulator only when a simulator runtime of the SDK's own version is installed, and signs. iOS apps do not
  quit on their own, so after its report the app keeps running there until the script terminates it.

`appIndexedDB` in the report counts the runs the caller app's own IndexedDB has seen on its graft origin: it goes up on
Android, and stays at 1 with WKWebView (macOS, iOS): WebKit keeps a cross-site frame's localStorage and IndexedDB
for a session only, as Safari does on the web. The host's storage is kept everywhere, which is where apps keep their
data.
