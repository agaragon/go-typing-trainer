// Package challenges_test validates the challenge catalogue of the web app
// against reference solutions in ../testdata/<challenge-id>/:
//
//	ok_*.go     must compile, meet the requirements and pass the tests
//	wrong_*.go  must compile and fail the tests
//	hang_*.go   must not finish within the time limit
//	panic_*.go  must end with a runtime error
//
// It guarantees that every challenge's tests accept different correct
// implementations and reject typical mistakes.
package challenges_test

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"goeval/check"
	"goeval/run"
)

const (
	catalog  = "../../src/data/challenges/go.json"
	testsDir = "../../src/data/challenges/go-tests"
	timeout  = 3 * time.Second
)

type challenge struct {
	ID           string             `json:"id"`
	Requirements check.Requirements `json:"requirements"`
}

func TestChallenges(t *testing.T) {
	data, err := os.ReadFile(catalog)
	if err != nil {
		t.Fatal(err)
	}
	var challenges []challenge
	if err := json.Unmarshal(data, &challenges); err != nil {
		t.Fatal(err)
	}
	for _, c := range challenges {
		t.Run(c.ID, func(t *testing.T) {
			t.Parallel()
			tests, err := os.ReadFile(filepath.Join(testsDir, c.ID+".go"))
			if err != nil {
				t.Fatalf("missing tests file: %v", err)
			}
			solutions, _ := filepath.Glob(filepath.Join("..", "testdata", c.ID, "*.go"))
			kinds := map[string]int{}
			for _, path := range solutions {
				name := filepath.Base(path)
				kind, _, _ := strings.Cut(name, "_")
				kinds[kind]++
				src, _ := os.ReadFile(path)
				t.Run(name, func(t *testing.T) {
					verify(t, kind, string(src), string(tests), c.Requirements)
				})
			}
			if kinds["ok"] == 0 || kinds["wrong"] == 0 {
				t.Errorf("needs at least one ok_ and one wrong_ reference solution, got %v", kinds)
			}
		})
	}
}

func verify(t *testing.T, kind, src, tests string, req check.Requirements) {
	static := check.Check(src, req)
	if !static.Compiles {
		t.Fatalf("reference solution does not compile: %+v", static.Diagnostics)
	}
	if kind == "ok" && !static.Passed {
		t.Errorf("requirements not met: %v", static.Missing)
	}

	done := make(chan run.Result, 1)
	go func() { done <- run.Run(src, tests) }()
	select {
	case res := <-done:
		switch kind {
		case "ok":
			if !res.Ok {
				t.Errorf("expected to pass, got failures=%v error=%q", res.Failures, res.Error)
			}
		case "wrong":
			if res.Ok || res.Error != "" || len(res.Failures) == 0 {
				t.Errorf("expected test failures, got %+v", res)
			}
		case "panic":
			if res.Error == "" {
				t.Errorf("expected a runtime error, got %+v", res)
			}
		case "hang":
			t.Errorf("expected to hang, finished with %+v", res)
		}
	case <-time.After(timeout):
		if kind != "hang" {
			t.Errorf("timed out after %v", timeout)
		}
	}
}
