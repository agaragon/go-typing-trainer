// genstdlib writes the type export data of the standard-library packages the
// checker supports into check/stdlib (one .x file per package). It runs at build
// time so the data always matches the Go toolchain in use.
//
//	go run ./tools/genstdlib
package main

import (
	"bufio"
	"bytes"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"golang.org/x/tools/go/gcexportdata"
)

// Packages solutions may import. Keep in sync with run/syms.
var packages = []string{
	"bytes", "context", "encoding/json", "errors", "fmt", "log", "maps", "math", "math/rand",
	"slices", "sort", "strconv", "strings", "sync", "sync/atomic", "time", "unicode", "unicode/utf8",
}

func main() {
	out := filepath.Join("check", "stdlib")
	if err := os.RemoveAll(out); err != nil {
		fail(err)
	}
	args := append([]string{"list", "-export", "-f", "{{.ImportPath}} {{.Export}}"}, packages...)
	listing, err := exec.Command("go", args...).Output()
	if err != nil {
		fail(fmt.Errorf("go list: %w", err))
	}
	sc := bufio.NewScanner(bytes.NewReader(listing))
	for sc.Scan() {
		path, file, _ := strings.Cut(sc.Text(), " ")
		if err := strip(file, filepath.Join(out, path+".x")); err != nil {
			fail(fmt.Errorf("%s: %w", path, err))
		}
	}
	fmt.Printf("wrote export data for %d packages to %s\n", len(packages), out)
}

func strip(src, dst string) error {
	f, err := os.Open(src)
	if err != nil {
		return err
	}
	defer f.Close()
	r, err := gcexportdata.NewReader(f)
	if err != nil {
		return err
	}
	data, err := io.ReadAll(r)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	return os.WriteFile(dst, data, 0o644)
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}
