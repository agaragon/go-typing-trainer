(define-fun abs2 ((n Int)) Int
  (ite (< n 0) (- n) n))
(check-sat)
