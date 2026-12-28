package main

import (
	"context"
	"time"
)

func Fetch(ctx context.Context, d time.Duration) (string, error) {
	time.Sleep(d)
	return "ok", nil
}
