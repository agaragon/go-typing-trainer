package main

import "math"

type Shape interface {
	Area() float64
	Perimeter() float64
}

type Rect struct{ W, H float64 }

func (r Rect) Area() float64      { return r.W * r.H }
func (r Rect) Perimeter() float64 { return r.W + r.H }

type Circle struct{ R float64 }

func (c *Circle) Area() float64      { return math.Pi * math.Pow(c.R, 2) }
func (c *Circle) Perimeter() float64 { return 2 * math.Pi * c.R }
