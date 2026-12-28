package main

func Swap(a, b *int) {
	tmp := a
	a = b
	b = tmp
}

func Inc(p *int) { *p += 1 }
