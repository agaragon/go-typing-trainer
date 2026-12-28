package main

func gen(nums ...int) <-chan int {
	out := make(chan int, len(nums))
	for _, n := range nums {
		out <- n
	}
	close(out)
	return out
}

func sq(in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		for {
			n, ok := <-in
			if !ok {
				close(out)
				return
			}
			out <- n * n
		}
	}()
	return out
}
