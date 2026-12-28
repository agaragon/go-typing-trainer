// Tests for challenge go-struct-tags-json. Evaluated together with the user's solution
// (same package): checkSolution returns one message per failed expectation.
package main

import (
	"encoding/json"
	"fmt"
)

func checkSolution() []string {
	var f []string
	b, err := json.Marshal(&User{ID: 1, Name: "Ana"})
	if err != nil || string(b) != `{"id":1,"name":"Ana"}` {
		f = append(f, fmt.Sprintf("json.Marshal = %s, %v; esperado {\"id\":1,\"name\":\"Ana\"}", b, err))
	}
	var u User
	if err := json.Unmarshal([]byte(`{"id":2,"name":"Bia","tags":["go"]}`), &u); err != nil || u.ID != 2 || len(u.Tags) != 1 {
		f = append(f, fmt.Sprintf("json.Unmarshal = %+v, %v", u, err))
	}
	return f
}
