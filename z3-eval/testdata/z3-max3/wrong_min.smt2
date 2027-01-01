(define-fun max3 ((a Int) (b Int) (c Int)) Int
  (ite (and (<= a b) (<= a c)) a
    (ite (<= b c) b c)))
(check-sat)
