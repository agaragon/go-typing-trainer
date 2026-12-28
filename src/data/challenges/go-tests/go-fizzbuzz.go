// Tests for challenge go-fizzbuzz. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	cases := map[int]string{1: "1", 3: "Fizz", 5: "Buzz", 15: "FizzBuzz", 30: "FizzBuzz", 98: "98", 99: "Fizz", 100: "Buzz"}
	for n, want := range cases {
		if got := FizzBuzz(n); got != want {
			f = append(f, fmt.Sprintf("FizzBuzz(%d) = %q; esperado %q", n, got, want))
		}
	}
	return f
}
