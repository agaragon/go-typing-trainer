package main

import (
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("not found")

func Find(m map[string]int, k string) (int, error) {
	if v, ok := m[k]; ok {
		return v, nil
	}
	return 0, fmt.Errorf("find %q: %v", k, ErrNotFound)
}
