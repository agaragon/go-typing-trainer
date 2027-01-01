(define-fun pot2 ((x (_ BitVec 8))) Bool
  (and (not (= x #x00))
       (= (bvand x (bvsub x #x01)) #x00)))
(check-sat)
