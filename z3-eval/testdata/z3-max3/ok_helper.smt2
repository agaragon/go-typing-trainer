(define-fun max2 ((x Int) (y Int)) Int (ite (> x y) x y))
(define-fun max3 ((a Int) (b Int) (c Int)) Int (max2 a (max2 b c)))
(check-sat)
