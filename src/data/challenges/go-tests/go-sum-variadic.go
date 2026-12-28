// Tests for challenge go-sum-variadic. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	if got := Sum(); got != 0 {
		f = append(f, fmt.Sprintf("Sum() = %d; esperado 0", got))
	}
	if got := Sum(1, 2, 3); got != 6 {
		f = append(f, fmt.Sprintf("Sum(1, 2, 3) = %d; esperado 6", got))
	}
	xs := []int{4, 5, 6, -15}
	if got := Sum(xs...); got != 0 {
		f = append(f, fmt.Sprintf("Sum(4, 5, 6, -15) = %d; esperado 0", got))
	}
	return f
}
