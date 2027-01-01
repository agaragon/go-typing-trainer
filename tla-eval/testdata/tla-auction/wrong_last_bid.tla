---- MODULE Leilao ----
EXTENDS Naturals
VARIABLES lances, vencedor

Valores == {10, 20, 30}

Maior(S) == CHOOSE x \in S : \A y \in S : x >= y

Init == lances = {} /\ vencedor = 0

Lance == \E v \in Valores \ lances :
           /\ lances' = lances \cup {v}
           /\ vencedor' = v /\ Maior(lances') > 0

Encerra == lances = Valores /\ UNCHANGED <<lances, vencedor>>

Next == Lance \/ Encerra
====
