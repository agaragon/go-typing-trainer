// Package syms exposes to Yaegi only the standard-library packages the
// challenges need (copied from yaegi/stdlib), which keeps the WASM small.
package syms

import "reflect"

var Symbols = map[string]map[string]reflect.Value{}
