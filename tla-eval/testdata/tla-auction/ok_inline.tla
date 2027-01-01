---- MODULE Leilao ----
EXTENDS Naturals
VARIABLES lances, vencedor
Init == lances = {} /\ vencedor = 0
Next == \/ \E v \in {10, 20, 30} :
             /\ v \notin lances
             /\ lances' = lances \cup {v}
             /\ vencedor' = CHOOSE x \in lances \cup {v} : \A y \in lances \cup {v} : y <= x
        \/ lances = {10, 20, 30} /\ UNCHANGED <<lances, vencedor>>
====
