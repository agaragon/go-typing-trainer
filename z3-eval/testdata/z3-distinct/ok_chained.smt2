(declare-const a Int) (declare-const b Int) (declare-const c Int)
(assert (and (distinct a b c) (<= 1 a) (< a b c) (<= c 3)))
(check-sat)
