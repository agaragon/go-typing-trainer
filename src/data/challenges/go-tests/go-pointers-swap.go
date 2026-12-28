// Tests for challenge go-pointers-swap. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	x, y := 1, 2
	Swap(&x, &y)
	if x != 2 || y != 1 {
		f = append(f, fmt.Sprintf("Swap: x=%d y=%d; esperado x=2 y=1", x, y))
	}
	Inc(&x)
	Inc(&x)
	if x != 4 {
		f = append(f, fmt.Sprintf("Inc duas vezes: x=%d; esperado 4", x))
	}
	return f
}
