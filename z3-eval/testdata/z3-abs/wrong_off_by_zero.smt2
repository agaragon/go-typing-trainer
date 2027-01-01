(define-fun abs2 ((n Int)) Int
  (ite (<= n 1) (- n) n))
(check-sat)
