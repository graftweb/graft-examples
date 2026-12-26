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
    cargo tauri android build --debug --apk --target aarch64    # or: cargo tauri android dev
    adb install -r gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
    adb shell am start -n dev.graft.example.tauri/.MainActivity

The report goes to the Rust side's standard output, which Android logs under the tag RustStdoutStderr
(`adb logcat | grep GRAFT_TAURI_REPORT`); the apps are on http://graft.<key>.localhost as on Windows. Start it twice:
`runs` must go up. Android sends a command's bytes as a JSON array (its WebView has no request bodies for Tauri's IPC),
which tauri-plugin-graft accepts from the release after 0.2.0; with 0.2.0 every app crashes with "expected raw bytes".
Until then, point the dependency in src-tauri/Cargo.toml at a checkout of the Graft repository
(`tauri-plugin-graft = { path = "../../../graft/packages/host-tauri/tauri-plugin" }`).

`cargo tauri android init` writes the command that builds the Rust side into the Gradle project; with the npm package of
the CLI instead (`npx @tauri-apps/cli`) that command is `npm run tauri`, which this repository has no script for.

## iOS

Not run in CI either: it needs Xcode and a simulator runtime of the same version as Xcode's iOS SDK (`tauri ios build`
refuses to build for the simulator otherwise). From tauri/src-tauri:

    cargo tauri ios init
    cargo tauri ios build --debug --target aarch64-sim
    xcrun simctl install booted <the .app it built>
    xcrun simctl launch booted dev.graft.example.tauri

The report is in the simulator's log: `xcrun simctl spawn booted log show --last 2m --predicate 'process CONTAINS "graft-tauri"' | grep GRAFT_TAURI_REPORT`.
The apps are on graft://<key> as on macOS. Closing the window at the end is not something iOS apps do: tao panics on the
way out ("AppState previously failed a state transition") after the report; that is the exit, not a failure.

`appIndexedDB` in the report counts the runs the caller app's own IndexedDB has seen on its graft origin: it goes up on
Android, and stays at 1 with WKWebView (macOS, iOS): WebKit keeps a cross-site frame's localStorage and IndexedDB
for a session only, as Safari does on the web. The host's storage is kept everywhere, which is where apps keep their
data.
