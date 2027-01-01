(define-fun hipotese ((x Int) (y Int)) Bool (and (> x 2) (> y 3)))
(define-fun tese ((x Int) (y Int)) Bool (> (+ x y) 5))
(declare-const x Int)
(declare-const y Int)
; Para provar "hipótese implica tese", mostre que a negação não tem modelo.
(assert (hipotese x y))
(assert (not (not (tese x y))))
(check-sat)
