package main

import "strings"

func WordCount(s string) map[string]int {
	counts := make(map[string]int)
	for _, w := range strings.Split(s, " ") {
		counts[w]++
	}
	return counts
}
