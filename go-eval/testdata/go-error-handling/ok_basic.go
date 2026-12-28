package main

import (
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("not found")

func Find(m map[string]int, k string) (int, error) {
	v, ok := m[k]
	if !ok {
		return 0, fmt.Errorf("find %q: %w", k, ErrNotFound)
	}
	return v, nil
}
