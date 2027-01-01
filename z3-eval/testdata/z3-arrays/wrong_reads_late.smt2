(define-fun troca ((a (Array Int Int)) (i Int) (j Int)) (Array Int Int)
  (let ((b (store a i (select a j))))
    (store b j (select b i))))
(check-sat)
