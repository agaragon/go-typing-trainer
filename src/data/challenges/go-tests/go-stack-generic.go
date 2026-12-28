// Tests for challenge go-stack-generic. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import "fmt"

func checkSolution() []string {
	var f []string
	var s Stack[string]
	if _, ok := s.Pop(); ok {
		f = append(f, "Pop em pilha vazia deveria devolver false")
	}
	s.Push("a")
	s.Push("b")
	if v, ok := s.Pop(); !ok || v != "b" {
		f = append(f, fmt.Sprintf("Pop() = %q, %v; esperado \"b\", true", v, ok))
	}
	if v, ok := s.Pop(); !ok || v != "a" {
		f = append(f, fmt.Sprintf("Pop() = %q, %v; esperado \"a\", true", v, ok))
	}
	var n Stack[int]
	n.Push(42)
	if v, _ := n.Pop(); v != 42 {
		f = append(f, fmt.Sprintf("Stack[int]: Pop() = %d; esperado 42", v))
	}
	if v, ok := n.Pop(); ok || v != 0 {
		f = append(f, "Pop em pilha vazia deveria devolver o valor zero")
	}
	return f
}
