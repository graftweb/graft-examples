#!/bin/sh
# Builds the Tauri example and runs it twice, then checks both reports: every check true, and the run counter kept in
# the app's storage one higher the second time. macOS, Linux, and Windows (Git Bash).
#
#   tauri/run.sh                          the released packages and plugin
#   GRAFT_SRC=../graft tauri/run.sh       a checkout of graftweb/graft instead: its packages and its Rust plugin
#
# Needs Node.js 22, Rust (rustup), and on macOS the Xcode command line tools; on Linux the WebKitGTK development
# packages (libwebkit2gtk-4.1-dev libgtk-3-dev libsoup-3.0-dev) and, without a display, xvfb-run.
set -eu
cd "$(dirname "$0")/.."
root=$(pwd)
say() { printf '\n== %s\n' "$*"; }
need() { command -v "$1" >/dev/null 2>&1 || { echo "missing: $1 ($2)"; exit 1; }; }
need node "Node.js 22: https://nodejs.org"
need cargo "Rust: https://rustup.rs"
if [ "$(uname)" = Darwin ]; then xcode-select -p >/dev/null 2>&1 || { echo "missing: Xcode command line tools (xcode-select --install)"; exit 1; }; fi

say "npm install"
npm install --no-audit --no-fund
manifest=tauri/src-tauri/Cargo.toml
if [ -n "${GRAFT_SRC:-}" ]; then
  # Windows (Git Bash): a native path (D:/a/...), which cargo and Node understand, not /d/a/...
  GRAFT_SRC=$(cd "$GRAFT_SRC" && { pwd -W 2>/dev/null || pwd; })
  export GRAFT_SRC
  say "graft from $GRAFT_SRC ($(git -C "$GRAFT_SRC" rev-parse --short HEAD 2>/dev/null || echo '?'))"
  (cd "$GRAFT_SRC" && npm install --no-audit --no-fund && npm run build)
  # A path dependency on the checkout's plugin, for this build only: a [patch] would not apply (cargo only warns that
  # it was not used), as the checkout's version is not a release's.
  lock=tauri/src-tauri/Cargo.lock
  cp "$manifest" "$manifest.orig"
  cp "$lock" "$lock.orig"
  trap 'mv "$manifest.orig" "$manifest"; mv "$lock.orig" "$lock"' EXIT
  sed "s|^tauri-plugin-graft = .*|tauri-plugin-graft = { path = \"$GRAFT_SRC/packages/host-tauri/tauri-plugin\" }|" "$manifest.orig" > "$manifest"
fi

say "frontend"
node tauri/build.mjs
say "cargo build"
cargo build --manifest-path "$manifest"

bin=tauri/src-tauri/target/debug/graft-tauri-runtime-example
[ -f "$bin.exe" ] && bin="$bin.exe"
run() {
  if [ "$(uname)" = Linux ] && [ -z "${DISPLAY:-}" ] && [ -z "${WAYLAND_DISPLAY:-}" ]; then xvfb-run -a "$bin"; else "$bin"; fi
}
report() { grep '^GRAFT_TAURI_REPORT ' | tail -1 | sed 's/^GRAFT_TAURI_REPORT //'; }
runs() { node -e 'const r = JSON.parse(process.argv[1]); console.log(r.runs ?? "")' "$1"; }

say "run 1"
first=$(run | report)
echo "$first"
say "run 2"
second=$(run | report)
echo "$second"

ok=true
for r in "$first" "$second"; do
  case "$r" in *'"ok":true'*) ;; *) ok=false ;; esac
done
a=$(runs "$first"); b=$(runs "$second")
[ -n "$a" ] && [ -n "$b" ] && [ "$b" -eq $((a + 1)) ] || ok=false
say "result"
echo "platform: $(uname -sm)"
echo "runs: $a then $b"
if $ok; then echo "GRAFT_TAURI_OK"; else echo "GRAFT_TAURI_FAILED"; exit 1; fi
