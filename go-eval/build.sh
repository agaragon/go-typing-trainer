#!/usr/bin/env sh
# Builds the Go evaluator WebAssembly module into public/wasm/.
# Requires Go (see go-eval/go.mod). Run from the repository root: npm run build:wasm
set -eu
cd "$(dirname "$0")"
go run ./tools/genstdlib
mkdir -p ../public/wasm
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o ../public/wasm/goeval.wasm ./cmd/goeval
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" ../public/wasm/wasm_exec.js
ls -l ../public/wasm/goeval.wasm | awk '{ printf "goeval.wasm: %.1f MB\n", $5 / 1e6 }'
