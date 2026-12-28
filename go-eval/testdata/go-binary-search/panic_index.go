package main

func BinarySearch(xs []int, target int) int {
	lo, hi := 0, len(xs)
	for lo <= hi {
		mid := (lo + hi) / 2
		if xs[mid] == target {
			return mid
		} else if xs[mid] < target {
			lo = mid + 1
		} else {
			hi = mid - 1
		}
	}
	return -1
}
