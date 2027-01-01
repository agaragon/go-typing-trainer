(declare-const x Int)
(declare-const y Int)
(assert (and (= x (+ y 4)) (= (* 2 y) 6)))
(check-sat)
