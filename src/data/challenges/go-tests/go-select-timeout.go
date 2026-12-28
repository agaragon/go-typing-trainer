// Tests for challenge go-select-timeout. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import (
	"context"
	"errors"
	"fmt"
	"time"
)

func checkSolution() []string {
	var f []string
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()
	if v, err := Fetch(ctx, 10*time.Millisecond); err != nil || v == "" {
		f = append(f, fmt.Sprintf("Fetch rápido = %q, %v; esperado valor e nil", v, err))
	}
	ctx2, cancel2 := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel2()
	start := time.Now()
	_, err := Fetch(ctx2, time.Second)
	if !errors.Is(err, context.DeadlineExceeded) {
		f = append(f, fmt.Sprintf("Fetch lento deveria devolver context.DeadlineExceeded; veio %v", err))
	}
	if time.Since(start) > 500*time.Millisecond {
		f = append(f, "Fetch lento deveria desistir no prazo do context")
	}
	return f
}
