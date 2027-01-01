(define-fun f ((x Int)) Int (+ (* 2 x) 1))
(declare-const r Int)
(assert (= r (f 20)))
(check-sat)
