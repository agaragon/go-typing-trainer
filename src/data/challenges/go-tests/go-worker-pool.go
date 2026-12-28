// Tests for challenge go-worker-pool. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import (
	"fmt"
	"sort"
)

func checkSolution() []string {
	var f []string
	got := Process([]int{1, 2, 3, 4, 5, 6, 7})
	sort.Ints(got)
	if fmt.Sprint(got) != "[2 4 6 8 10 12 14]" {
		f = append(f, fmt.Sprintf("Process(1..7) ordenado = %v; esperado [2 4 6 8 10 12 14]", got))
	}
	if got := Process(nil); len(got) != 0 {
		f = append(f, "Process(nil) deveria devolver vazio")
	}
	return f
}
