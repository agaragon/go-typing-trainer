package run

import (
	"strings"
	"testing"
)

const tests = "package main\n\nimport \"fmt\"\n\nfunc checkSolution() []string {\n\tif Double(2) != 4 {\n\t\treturn []string{fmt.Sprint(\"Double(2) = \", Double(2))}\n\t}\n\treturn nil\n}\n"

func TestRun(t *testing.T) {
	ok := Run("package main\n\nimport \"fmt\"\n\nfunc Double(x int) int { return x * 2 }\n\nfunc main() { fmt.Println(Double(1)) }\n", tests)
	if !ok.Ok || ok.Stdout != "" {
		t.Fatalf("expected pass without running main: %+v", ok)
	}
	bad := Run("package main\n\nfunc Double(x int) int { return x + 1 }\n", tests)
	if bad.Ok || len(bad.Failures) != 1 || !strings.Contains(bad.Failures[0], "3") {
		t.Fatalf("expected one failure: %+v", bad)
	}
	syntax := Run("package main\n\nfunc Double(x int) int {\n", tests)
	if syntax.Ok || !strings.HasPrefix(syntax.Error, "solução:") {
		t.Fatalf("expected solution parse error: %+v", syntax)
	}
	missing := Run("package main\n", tests)
	if missing.Ok || missing.Error == "" {
		t.Fatalf("expected undefined Double: %+v", missing)
	}
	panics := Run("package main\n\nfunc Double(x int) int { var m map[string]int; m[\"a\"] = 1; return 0 }\n", tests)
	if panics.Ok || panics.Error == "" {
		t.Fatalf("expected runtime error: %+v", panics)
	}
}
