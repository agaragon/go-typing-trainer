// Tests for challenge go-word-count. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	got := WordCount("go  é go\n\tgopher é")
	want := map[string]int{"go": 2, "é": 2, "gopher": 1}
	if len(got) != len(want) {
		f = append(f, fmt.Sprintf("WordCount devolveu %d palavras; esperado %d", len(got), len(want)))
	}
	for k, v := range want {
		if got[k] != v {
			f = append(f, fmt.Sprintf("counts[%q] = %d; esperado %d", k, got[k], v))
		}
	}
	return f
}
