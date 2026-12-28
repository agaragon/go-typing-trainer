// Tests for challenge go-error-handling. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import (
	"errors"
	"fmt"
	"strings"
)

func checkSolution() []string {
	var f []string
	m := map[string]int{"a": 1}
	if v, err := Find(m, "a"); err != nil || v != 1 {
		f = append(f, fmt.Sprintf(`Find(m, "a") = %d, %v; esperado 1, nil`, v, err))
	}
	_, err := Find(m, "x")
	if !errors.Is(err, ErrNotFound) {
		f = append(f, "o erro de chave ausente deveria envolver ErrNotFound (%w)")
	}
	if err == nil || !strings.Contains(err.Error(), `"x"`) {
		f = append(f, fmt.Sprintf("a mensagem deveria citar a chave: %v", err))
	}
	return f
}
