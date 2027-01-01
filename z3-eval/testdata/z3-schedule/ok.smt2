; Três tarefas numa máquina: A dura 2, B dura 3, C dura 1. Tudo termina até 6; C depois de A.
(declare-const a Int)
(declare-const b Int)
(declare-const c Int)
(define-fun sem-conflito ((s1 Int) (d1 Int) (s2 Int) (d2 Int)) Bool
  (or (<= (+ s1 d1) s2) (<= (+ s2 d2) s1)))
(assert (and (>= a 0) (>= b 0) (>= c 0)))
(assert (and (<= (+ a 2) 6) (<= (+ b 3) 6) (<= (+ c 1) 6)))
(assert (sem-conflito a 2 b 3))
(assert (sem-conflito a 2 c 1))
(assert (sem-conflito b 3 c 1))
(assert (>= c (+ a 2)))
(check-sat)
(get-model)
