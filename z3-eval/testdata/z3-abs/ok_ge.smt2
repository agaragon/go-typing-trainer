(define-fun abs2 ((v Int)) Int (ite (>= v 0) v (* -1 v)))
(check-sat)
