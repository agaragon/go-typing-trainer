; A diz: "B é mentiroso". B diz: "A e eu somos do mesmo tipo".
(declare-const a Bool)
(declare-const b Bool)
(assert (= a (not b)))
(check-sat)
(get-model)
