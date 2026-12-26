#!/bin/sh
# Builds the Tauri example for Android or the iOS Simulator and runs it twice on the emulator or simulator that is
# running, then checks both reports as run.sh does: every check true, and the run counter kept in the app's storage one
# higher the second time.
#
#   tauri/mobile.sh android [build|run]   an emulator or a device (adb devices) for run; ANDROID_HOME, NDK_HOME and
#                                         Java 17 or later for build
#   tauri/mobile.sh ios [build|run]       a booted simulator (xcrun simctl boot <udid>) for run; Xcode and xcodegen
#   GRAFT_SRC=../graft tauri/mobile.sh android    a checkout of graftweb/graft instead: its packages and its plugin
#
# Without build or run, both. Needs Node.js 22 and Rust (rustup); the script adds the Rust targets it builds for.
set -eu
platform=${1:?usage: tauri/mobile.sh android|ios [build|run]}
what=${2:-all}
cd "$(dirname "$0")/.."
app=tauri/src-tauri
id=dev.graft.example.tauri
say() { printf '\n== %s\n' "$*"; }
runs() { node -e 'let r = {}; try { r = JSON.parse(process.argv[1]); } catch {} console.log(r.runs ?? "")' "$1"; }

# The Android target: the device's ABI, or the machine's (an emulator runs the host's architecture).
android_target() {
  abi=$(adb shell getprop ro.product.cpu.abi 2>/dev/null | tr -d '\r' || true)
  case "${abi:-$(uname -m)}" in
    arm64-v8a | arm64 | aarch64) echo aarch64 ;;
    x86_64) echo x86_64 ;;
    *) echo "unsupported Android ABI: ${abi:-$(uname -m)}" >&2; exit 1 ;;
  esac
}

build() {
  say "npm install"
  npm install --no-audit --no-fund
  if [ -n "${GRAFT_SRC:-}" ]; then
    GRAFT_SRC=$(cd "$GRAFT_SRC" && pwd)
    export GRAFT_SRC
    say "graft from $GRAFT_SRC ($(git -C "$GRAFT_SRC" rev-parse --short HEAD 2>/dev/null || echo '?'))"
    (cd "$GRAFT_SRC" && npm install --no-audit --no-fund && npm run build)
    # A path dependency on the checkout's plugin: a [patch] would not apply, its version is not a release's.
    cp "$app/Cargo.toml" "$app/Cargo.toml.orig"
    cp "$app/Cargo.lock" "$app/Cargo.lock.orig"
    trap 'mv "$app/Cargo.toml.orig" "$app/Cargo.toml"; mv "$app/Cargo.lock.orig" "$app/Cargo.lock"' EXIT
    sed "s|^tauri-plugin-graft = .*|tauri-plugin-graft = { path = \"$GRAFT_SRC/packages/host-tauri/tauri-plugin\" }|" "$app/Cargo.toml.orig" > "$app/Cargo.toml"
  fi
  say "frontend"
  node tauri/build.mjs
  case "$platform" in
    android)
      target=$(android_target)
      rustup target add "$target-linux-android"
      [ -d "$app/gen/android" ] || (cd "$app" && npm run tauri -- android init --ci)
      say "android build ($target)"
      (cd "$app" && npm run tauri -- android build --debug --apk --target "$target" --ci)
      ;;
    ios)
      # cargo and xcodebuild rather than `tauri ios build`, which builds for the simulator only when a simulator
      # runtime of the SDK's own version is installed, and signs.
      [ "$(uname -m)" = arm64 ] || { echo "the iOS build needs an Apple Silicon Mac (aarch64-apple-ios-sim)"; exit 1; }
      rustup target add aarch64-apple-ios-sim
      [ -d "$app/gen/apple" ] || (cd "$app" && npm run tauri -- ios init --ci)
      say "rust (aarch64-apple-ios-sim)"
      (cd "$app" && SDKROOT=$(xcrun --sdk iphonesimulator --show-sdk-path) IPHONEOS_DEPLOYMENT_TARGET=15.0 cargo build --target aarch64-apple-ios-sim --lib --features tauri/custom-protocol)
      mkdir -p "$app/gen/apple/Externals/arm64/debug"
      cp "$app/target/aarch64-apple-ios-sim/debug/libgraft_tauri_runtime_example_lib.a" "$app/gen/apple/Externals/arm64/debug/libapp.a"
      # The project's own Rust step calls back into a running `tauri ios build`: the library is built above instead.
      proj=$(ls -d "$app"/gen/apple/*.xcodeproj)
      sed 's|shellScript = ".*tauri ios xcode-script.*";$|shellScript = "true";|' "$proj/project.pbxproj" > "$proj/project.pbxproj.new"
      mv "$proj/project.pbxproj.new" "$proj/project.pbxproj"
      say "xcodebuild"
      xcodebuild -project "$proj" -scheme "$(basename "$proj" .xcodeproj)_iOS" -configuration debug -sdk iphonesimulator -arch arm64 \
        -derivedDataPath "$app/target/ios-sim" CODE_SIGNING_ALLOWED=NO build -quiet
      ;;
    *) echo "usage: tauri/mobile.sh android|ios [build|run]"; exit 1 ;;
  esac
}

# Starts the app and prints its report (the Rust side's standard output) once it is there.
run_once() {
  case "$platform" in
    android)
      adb logcat -c
      adb shell am start -n "$id/.MainActivity" >/dev/null
      for _ in $(seq 1 120); do
        r=$(adb logcat -d | grep -o 'GRAFT_TAURI_REPORT .*' | tail -1 | sed 's/^GRAFT_TAURI_REPORT //')
        [ -n "$r" ] && break
        sleep 1
      done
      # The page closes the window after its report; make sure the process is gone before the next run.
      sleep 2
      adb shell am force-stop "$id"
      ;;
    ios)
      # The app's standard output goes to a file (simctl --stdout); newer Simulators send it to the unified log
      # instead, which is slower to search, so that is looked at every tenth time.
      out=$(pwd)/$app/target/ios-sim/stdout.txt
      rm -f "$out"
      since=$(date '+%Y-%m-%d %H:%M:%S')
      xcrun simctl launch --terminate-running-process --stdout="$out" --stderr="$out" booted "$id" >/dev/null
      for i in $(seq 1 90); do
        sleep 2
        r=$(grep -o 'GRAFT_TAURI_REPORT .*' "$out" 2>/dev/null | tail -1 | sed 's/^GRAFT_TAURI_REPORT //')
        if [ -z "$r" ] && [ $((i % 10)) -eq 0 ]; then
          r=$(xcrun simctl spawn booted log show --start "$since" --style compact --predicate 'process CONTAINS "graft-tauri"' 2>/dev/null |
            grep -o 'GRAFT_TAURI_REPORT .*' | tail -1 | sed 's/^GRAFT_TAURI_REPORT //')
        fi
        [ -n "$r" ] && break
      done
      if [ -z "$r" ]; then
        echo "no report; the app's output, then its log:" >&2
        tail -40 "$out" >&2 2>/dev/null || true
        xcrun simctl spawn booted log show --start "$since" --style compact --predicate 'process CONTAINS "graft-tauri"' 2>/dev/null | tail -40 >&2 || true
      fi
      xcrun simctl terminate booted "$id" 2>/dev/null || true
      ;;
  esac
  echo "${r:-}"
}

run() {
  case "$platform" in
    android)
      apk=$(find "$app/gen/android/app/build/outputs/apk" -name '*.apk' | head -1)
      say "install $apk"
      adb install -r "$apk"
      ;;
    ios)
      bundle=$(ls -d "$app"/target/ios-sim/Build/Products/debug-iphonesimulator/*.app)
      say "install $bundle"
      xcrun simctl install booted "$bundle"
      ;;
  esac
  say "run 1"
  first=$(run_once)
  echo "$first"
  say "run 2"
  second=$(run_once)
  echo "$second"
  ok=true
  for r in "$first" "$second"; do
    case "$r" in *'"ok":true'*) ;; *) ok=false ;; esac
  done
  a=$(runs "$first"); b=$(runs "$second")
  [ -n "$a" ] && [ -n "$b" ] && [ "$b" -eq $((a + 1)) ] || ok=false
  say "result"
  echo "platform: $platform"
  echo "runs: $a then $b"
  if $ok; then echo "GRAFT_TAURI_OK"; else echo "GRAFT_TAURI_FAILED"; exit 1; fi
}

case "$what" in
  build) build ;;
  run) run ;;
  all) build; run ;;
  *) echo "usage: tauri/mobile.sh android|ios [build|run]"; exit 1 ;;
esac
