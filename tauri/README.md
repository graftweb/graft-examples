# Graft host in Tauri

A Tauri 2 application that is a Graft host (Graft docs/design/01 §10.2): createHost with the graft:// runtime and storage
on disk from @graftweb/host-tauri, and the Rust plugin tauri-plugin-graft. Two apps are installed from files: one keeps
a run counter in its storage domain and exposes a method; the other calls that method through the host. The page
checks the result, prints it on the Rust side and closes the window.

| Check | |
|---|---|
| graftOrigins | each app on an origin of its own: graft://<key> on macOS, iOS and Linux, http://graft.<key>.localhost on Windows and Android |
| ready | both apps connect over the host router and become ready |
| appToAppThroughHost | one app calls another through the host |
| storageKept | the counter survives a restart (run it twice: runs goes up) |
| contentsOnDisk | a 100 KB file the app writes is an object under <app data>/graft/objects |

## Run

`tauri/run.sh` builds it and runs it twice (the second run must count one more), on macOS, Linux and Windows (Git
Bash). It needs Node.js 22 and Rust; on macOS the Xcode command line tools; on Linux the WebKitGTK development packages
(Ubuntu: libwebkit2gtk-4.1-dev libgtk-3-dev libsoup-3.0-dev) and, without a display, xvfb-run.

    tauri/run.sh                      # ends with GRAFT_TAURI_OK, or GRAFT_TAURI_FAILED and the reports
    GRAFT_TAURI_REPORT {"platform":"…","runs":1,…,"ok":true}

`GRAFT_SRC=../graft tauri/run.sh` uses a checkout of graftweb/graft instead: it builds it, bundles its packages, and
patches the Rust dependency to its plugin. CI runs the script on Linux, macOS and Windows (`graft_ref` of a manual run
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

## Android

Not run in CI: it needs the Android SDK and NDK and an emulator or a device. The example is a library with a mobile entry point (src-tauri/src/lib.rs), as Tauri's mobile targets want. With them, from tauri/src-tauri:

    cargo install tauri-cli --version "^2"
    cargo tauri android init
    cargo tauri android dev               # or: cargo tauri android build, then install the APK

The report goes to the Rust side's standard output (`adb logcat | grep GRAFT_TAURI_REPORT`); the apps are on
http://graft.<key>.localhost as on Windows.
