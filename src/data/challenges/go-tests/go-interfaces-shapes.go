// Tests for challenge go-interfaces-shapes. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import (
	"fmt"
	"math"
)

func checkSolution() []string {
	var f []string
	shapes := []Shape{Rect{3, 4}, &Circle{1}}
	want := []struct{ a, p float64 }{{12, 14}, {math.Pi, 2 * math.Pi}}
	for i, s := range shapes {
		if math.Abs(s.Area()-want[i].a) > 1e-9 || math.Abs(s.Perimeter()-want[i].p) > 1e-9 {
			f = append(f, fmt.Sprintf("%T: área %.4f perímetro %.4f; esperado %.4f e %.4f", s, s.Area(), s.Perimeter(), want[i].a, want[i].p))
		}
	}
	return f
}
