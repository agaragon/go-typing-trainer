// Package run runs a Go solution in the Yaegi interpreter and evaluates a
// test function written in Go (stored as data alongside the challenge).
package run

import (
	"bytes"
	"fmt"
	"go/ast"
	"go/parser"
	"go/printer"
	"go/token"
	"reflect"

	"github.com/traefik/yaegi/interp"
	stdlib "goeval/run/syms"
)

type Result struct {
	Ok       bool     `json:"ok"`
	Failures []string `json:"failures"`
	Error    string   `json:"error,omitempty"`
	Stdout   string   `json:"stdout,omitempty"`
}

// Run evaluates the solution (package main), then the test source, which must
// define `func checkSolution() []string` returning one message per failure.
func Run(solution, tests string) (res Result) {
	res.Failures = []string{}
	defer func() {
		if r := recover(); r != nil {
			res.Ok = false
			res.Error = fmt.Sprintf("panic: %v", r)
		}
	}()
	var stdout bytes.Buffer
	i := interp.New(interp.Options{Stdout: &stdout, Stderr: &stdout})
	if err := i.Use(stdlib.Symbols); err != nil {
		return Result{Error: err.Error()}
	}
	program, err := merge(solution, tests)
	if err != nil {
		res.Error = err.Error()
		return
	}
	if _, err := i.Eval(program); err != nil {
		res.Error = err.Error()
		return
	}
	v, err := i.Eval("main.checkSolution()")
	if err != nil {
		res.Error = err.Error()
		return
	}
	if fails, ok := v.Interface().([]string); ok {
		res.Failures = append(res.Failures, fails...)
	} else {
		res.Error = "checkSolution returned " + reflect.TypeOf(v.Interface()).String()
		return
	}
	res.Stdout = stdout.String()
	res.Ok = len(res.Failures) == 0
	return
}

// merge builds one file from the solution and the tests: Yaegi rejects the same
// package imported by two separate evaluations. It also drops the user's main
// so that evaluating the program does not run it.
func merge(solution, tests string) (string, error) {
	fset := token.NewFileSet()
	sol, err := parser.ParseFile(fset, "solution.go", solution, 0)
	if err != nil {
		return "", fmt.Errorf("solução: %w", err)
	}
	tst, err := parser.ParseFile(fset, "tests.go", tests, 0)
	if err != nil {
		return "", fmt.Errorf("testes: %w", err)
	}
	imports := map[string]bool{}
	var specs []ast.Spec
	var decls []ast.Decl
	for _, f := range []*ast.File{sol, tst} {
		for _, d := range f.Decls {
			if g, ok := d.(*ast.GenDecl); ok && g.Tok == token.IMPORT {
				for _, sp := range g.Specs {
					is := sp.(*ast.ImportSpec)
					key := is.Path.Value
					if is.Name != nil {
						key = is.Name.Name + " " + key
					}
					if !imports[key] {
						imports[key] = true
						specs = append(specs, &ast.ImportSpec{Name: is.Name, Path: &ast.BasicLit{Kind: token.STRING, Value: is.Path.Value}})
					}
				}
				continue
			}
			if fd, ok := d.(*ast.FuncDecl); ok && fd.Recv == nil && fd.Name.Name == "main" && f == sol {
				continue
			}
			decls = append(decls, d)
		}
	}
	out := &ast.File{Name: ast.NewIdent("main")}
	if len(specs) > 0 {
		out.Decls = append(out.Decls, &ast.GenDecl{Tok: token.IMPORT, Lparen: 1, Specs: specs})
	}
	out.Decls = append(out.Decls, decls...)
	var buf bytes.Buffer
	if err := printer.Fprint(&buf, fset, out); err != nil {
		return "", err
	}
	return buf.String(), nil
}
