//go:build js && wasm

// Command goeval is the WebAssembly module used by the web app. It exposes:
//
//	goCheck(source, requirementsJSON) → JSON check.Result   (static, no execution)
//	goRun(source, testsSource)        → JSON run.Result     (Yaegi interpreter)
//
// goRun blocks; the app calls it inside a Web Worker and enforces a time limit
// by terminating the worker. If the Go runtime aborts (e.g. deadlock), the
// call returns undefined and the worker must be recreated.
package main

import (
	"encoding/json"
	"syscall/js"

	"goeval/check"
	"goeval/run"
)

func main() {
	js.Global().Set("goCheck", js.FuncOf(func(this js.Value, args []js.Value) any {
		var req check.Requirements
		if len(args) > 1 {
			_ = json.Unmarshal([]byte(args[1].String()), &req)
		}
		return marshal(check.Check(args[0].String(), req))
	}))
	js.Global().Set("goRun", js.FuncOf(func(this js.Value, args []js.Value) any {
		return marshal(run.Run(args[0].String(), args[1].String()))
	}))
	js.Global().Set("goEvalReady", true)
	select {}
}

func marshal(v any) string {
	out, _ := json.Marshal(v)
	return string(out)
}
