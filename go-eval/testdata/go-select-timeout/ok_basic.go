package main

import (
	"context"
	"time"
)

func Fetch(ctx context.Context, d time.Duration) (string, error) {
	ch := make(chan string, 1)
	go func() {
		time.Sleep(d)
		ch <- "ok"
	}()
	select {
	case v := <-ch:
		return v, nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}
