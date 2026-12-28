// Tests for challenge go-binary-search. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	xs := []int{1, 3, 5, 7, 9, 11}
	for target, want := range map[int]int{1: 0, 11: 5, 7: 3, 4: -1, 0: -1, 12: -1} {
		if got := BinarySearch(xs, target); got != want {
			f = append(f, fmt.Sprintf("BinarySearch(%v, %d) = %d; esperado %d", xs, target, got, want))
		}
	}
	if got := BinarySearch(nil, 1); got != -1 {
		f = append(f, fmt.Sprintf("BinarySearch(nil, 1) = %d; esperado -1", got))
	}
	return f
}
