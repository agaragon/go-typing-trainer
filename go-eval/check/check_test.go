package check

import (
	"reflect"
	"testing"
)

func TestDiagnostics(t *testing.T) {
	res := Check("package main\n\nfunc main() {\n\tx := 1\n}\n", Requirements{})
	if res.Compiles || len(res.Diagnostics) != 1 || res.Diagnostics[0].Msg != "declared and not used: x" || res.Diagnostics[0].Line != 4 {
		t.Fatalf("unexpected result: %+v", res)
	}
	res = Check("package main\n\nfunc main() {\n\tfmt.Println(\n}\n", Requirements{})
	if res.Compiles || res.Diagnostics[0].Kind != "syntax" || res.Diagnostics[0].Line == 0 {
		t.Fatalf("unexpected result: %+v", res)
	}
}

func TestImports(t *testing.T) {
	ok := Check("package main\n\nimport (\n\t\"context\"\n\t\"encoding/json\"\n\t\"time\"\n)\n\nfunc F(ctx context.Context, d time.Duration) ([]byte, error) { return json.Marshal(d) }\n", Requirements{
		Funcs: map[string]string{"F": "func(context.Context, time.Duration) ([]byte, error)"},
	})
	if !ok.Passed {
		t.Fatalf("expected pass: %+v", ok)
	}
	bad := Check("package main\n\nimport \"net/http\"\n\nvar _ = http.Get\n", Requirements{})
	if bad.Compiles {
		t.Fatal("net/http should not be importable")
	}
}

func TestRequirements(t *testing.T) {
	src := "package main\n\ntype S[T any] struct{ v []T }\n\nfunc (s *S[T]) Push(v T) { s.v = append(s.v, v) }\n\nfunc Sum(xs ...int) (total int) {\n\tfor _, x := range xs {\n\t\ttotal += x\n\t}\n\treturn\n}\n"
	res := Check(src, Requirements{
		Funcs: map[string]string{"S.Push": "func(T)", "Sum": "func(...int) int", "Missing": "func()"},
		Uses:  []string{"generics", "range", "select"},
	})
	want := []string{"função Missing não encontrada", "não usa select"}
	if !reflect.DeepEqual(res.Missing, want) || res.Passed {
		t.Fatalf("missing = %v, want %v", res.Missing, want)
	}
}
