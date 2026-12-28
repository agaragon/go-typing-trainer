package main

type User struct {
	ID   int
	Name string
	Tags []string `json:"tags"`
}
