// Tests for challenge go-reverse-string. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	for in, want := range map[string]string{"": "", "a": "a", "abc": "cba", "olá": "álo", "Go💙": "💙oG"} {
		if got := Reverse(in); got != want {
			f = append(f, fmt.Sprintf("Reverse(%q) = %q; esperado %q", in, got, want))
		}
	}
	return f
}
