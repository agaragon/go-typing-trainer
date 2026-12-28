package main

import "fmt"

func FizzBuzz(n int) (out string) {
	switch {
	case n%3 == 0 && n%5 == 0:
		out = "Fizz" + "Buzz"
	case n%3 == 0:
		out = "Fizz"
	case n%5 == 0:
		out = "Buzz"
	default:
		out = fmt.Sprint(n)
	}
	return
}
