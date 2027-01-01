(define-fun pot2 ((x (_ BitVec 8))) Bool
  (= (bvand x (bvsub x #x01)) #x00))
(check-sat)
