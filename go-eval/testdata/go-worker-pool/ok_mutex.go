package main

import "sync"

func Process(input []int) []int {
	var (
		mu  sync.Mutex
		wg  sync.WaitGroup
		out = []int{}
	)
	jobs := make(chan int, len(input))
	for _, j := range input {
		jobs <- j
	}
	close(jobs)
	for w := 0; w < 3; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range jobs {
				mu.Lock()
				out = append(out, j*2)
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	return out
}
