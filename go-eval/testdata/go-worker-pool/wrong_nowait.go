package main

func Process(input []int) []int {
	var out []int
	for _, j := range input {
		go func(j int) { out = append(out, j*2) }(j)
	}
	return out
}
