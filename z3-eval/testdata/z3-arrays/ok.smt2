(define-fun troca ((a (Array Int Int)) (i Int) (j Int)) (Array Int Int)
  (store (store a i (select a j)) j (select a i)))
(check-sat)
