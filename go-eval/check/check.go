// Package check is a static checker for Go solutions: it parses and type-checks
// the code (no execution) and verifies required signatures and constructs.
package check

import (
	"bytes"
	"embed"
	"fmt"
	"go/ast"
	"go/parser"
	"go/scanner"
	"go/token"
	"go/types"
	"sort"
	"strings"

	"golang.org/x/tools/go/gcexportdata"
)

//go:embed stdlib
var stdlib embed.FS

type Diagnostic struct {
	Line int    `json:"line"`
	Col  int    `json:"col"`
	Msg  string `json:"msg"`
	Kind string `json:"kind"` // "syntax" | "type"
}

type Requirements struct {
	// "Reverse" → "func(string) string"; methods as "Stack.Push".
	Funcs map[string]string `json:"funcs"`
	// Constructs that must appear: go, defer, select, chan-recv, chan-send, range, generics, closure.
	Uses []string `json:"uses"`
}

type Result struct {
	Compiles    bool              `json:"compiles"`
	Diagnostics []Diagnostic      `json:"diagnostics"`
	Funcs       map[string]string `json:"funcs"`
	Missing     []string          `json:"missing"`
	Passed      bool              `json:"passed"`
}

type importer struct {
	fset     *token.FileSet
	packages map[string]*types.Package
}

func (im *importer) Import(path string) (*types.Package, error) {
	if p, ok := im.packages[path]; ok && p.Complete() {
		return p, nil
	}
	data, err := stdlib.ReadFile("stdlib/" + path + ".x")
	if err != nil {
		return nil, fmt.Errorf("package %q is not available in the checker", path)
	}
	return gcexportdata.Read(bytes.NewReader(data), im.fset, im.packages, path)
}

func Check(src string, req Requirements) Result {
	res := Result{Funcs: map[string]string{}, Diagnostics: []Diagnostic{}, Missing: []string{}}
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, "solution.go", src, parser.AllErrors)
	if err != nil {
		if list, ok := err.(scanner.ErrorList); ok {
			for _, e := range list {
				res.Diagnostics = append(res.Diagnostics, Diagnostic{e.Pos.Line, e.Pos.Column, e.Msg, "syntax"})
			}
		} else {
			res.Diagnostics = append(res.Diagnostics, Diagnostic{0, 0, err.Error(), "syntax"})
		}
		if len(res.Diagnostics) > 10 {
			res.Diagnostics = res.Diagnostics[:10]
		}
		return res
	}

	conf := types.Config{
		Importer: &importer{fset: fset, packages: map[string]*types.Package{}},
		Error: func(err error) {
			if te, ok := err.(types.Error); ok {
				p := fset.Position(te.Pos)
				res.Diagnostics = append(res.Diagnostics, Diagnostic{p.Line, p.Column, te.Msg, "type"})
			}
		},
	}
	info := &types.Info{Defs: map[*ast.Ident]types.Object{}}
	pkg, _ := conf.Check("main", fset, []*ast.File{file}, info)
	res.Compiles = len(res.Diagnostics) == 0

	if pkg != nil {
		collectFuncs(pkg, res.Funcs)
	}
	for name, want := range req.Funcs {
		got, ok := res.Funcs[name]
		switch {
		case !ok:
			res.Missing = append(res.Missing, fmt.Sprintf("função %s não encontrada", name))
		case got != want:
			res.Missing = append(res.Missing, fmt.Sprintf("%s tem assinatura %s; esperado %s", name, got, want))
		}
	}
	used := constructs(file)
	for _, u := range req.Uses {
		if !used[u] {
			res.Missing = append(res.Missing, "não usa "+u)
		}
	}
	sort.Strings(res.Missing)
	res.Passed = res.Compiles && len(res.Missing) == 0
	return res
}

// collectFuncs lists functions and methods with parameter names dropped, so
// `func Reverse(s string) string` and `func Reverse(str string) string` match.
func collectFuncs(pkg *types.Package, out map[string]string) {
	scope := pkg.Scope()
	for _, name := range scope.Names() {
		switch obj := scope.Lookup(name).(type) {
		case *types.Func:
			out[name] = sigString(obj.Type().(*types.Signature))
		case *types.TypeName:
			named, ok := obj.Type().(*types.Named)
			if !ok {
				continue
			}
			for i := 0; i < named.NumMethods(); i++ {
				m := named.Method(i)
				out[name+"."+m.Name()] = sigString(m.Type().(*types.Signature))
			}
		}
	}
}

func sigString(sig *types.Signature) string {
	q := func(p *types.Package) string { return p.Name() }
	tuple := func(t *types.Tuple, variadic bool) []string {
		var parts []string
		for i := 0; i < t.Len(); i++ {
			s := types.TypeString(t.At(i).Type(), q)
			if variadic && i == t.Len()-1 {
				s = "..." + strings.TrimPrefix(s, "[]")
			}
			parts = append(parts, s)
		}
		return parts
	}
	s := "func(" + strings.Join(tuple(sig.Params(), sig.Variadic()), ", ") + ")"
	results := tuple(sig.Results(), false)
	switch len(results) {
	case 0:
	case 1:
		s += " " + results[0]
	default:
		s += " (" + strings.Join(results, ", ") + ")"
	}
	return s
}

func constructs(file *ast.File) map[string]bool {
	used := map[string]bool{}
	ast.Inspect(file, func(n ast.Node) bool {
		switch x := n.(type) {
		case *ast.GoStmt:
			used["go"] = true
		case *ast.DeferStmt:
			used["defer"] = true
		case *ast.SelectStmt:
			used["select"] = true
		case *ast.SendStmt:
			used["chan-send"] = true
		case *ast.UnaryExpr:
			if x.Op == token.ARROW {
				used["chan-recv"] = true
			}
		case *ast.RangeStmt:
			used["range"] = true
		case *ast.FuncLit:
			used["closure"] = true
		case *ast.TypeSpec:
			if x.TypeParams != nil {
				used["generics"] = true
			}
		case *ast.FuncDecl:
			if x.Type.TypeParams != nil {
				used["generics"] = true
			}
		}
		return true
	})
	return used
}
