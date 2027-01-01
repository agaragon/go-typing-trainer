(define-fun troca ((a (Array Int Int)) (i Int) (j Int)) (Array Int Int)
  (store a i (select a j)))
(check-sat)
