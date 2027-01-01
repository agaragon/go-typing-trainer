(define-fun pot2 ((x (_ BitVec 8))) Bool
  (and (distinct x #x00) (= #x00 (bvand x (bvadd x #xff)))))
(check-sat)
