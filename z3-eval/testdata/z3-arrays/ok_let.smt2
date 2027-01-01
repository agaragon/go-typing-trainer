(define-fun troca ((a (Array Int Int)) (i Int) (j Int)) (Array Int Int)
  (let ((vi (select a i)) (vj (select a j)))
    (store (store a j vi) i vj)))
(check-sat)
