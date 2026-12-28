// Tests for challenge go-channels-pipeline. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	var got []int
	for v := range sq(gen(2, 3, 4)) {
		got = append(got, v)
	}
	if fmt.Sprint(got) != "[4 9 16]" {
		f = append(f, fmt.Sprintf("sq(gen(2, 3, 4)) = %v; esperado [4 9 16]", got))
	}
	n := 0
	for range sq(gen()) {
		n++
	}
	if n != 0 {
		f = append(f, "sq(gen()) deveria fechar sem valores")
	}
	return f
}
