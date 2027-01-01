(declare-const a Int) (declare-const b Int) (declare-const c Int)
(define-fun f ((x Int) (y Int)) Bool (or (< x y) (> x y)))
(assert (and (= a 0) (= c 2) (= b 3) (f a b)))
(check-sat)
