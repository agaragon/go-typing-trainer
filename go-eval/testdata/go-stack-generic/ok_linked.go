package main

type node[T any] struct {
	val  T
	next *node[T]
}

type Stack[T any] struct {
	head *node[T]
}

func (s *Stack[T]) Push(v T) { s.head = &node[T]{v, s.head} }

func (s *Stack[T]) Pop() (v T, ok bool) {
	if s.head == nil {
		return
	}
	v, s.head = s.head.val, s.head.next
	return v, true
}
