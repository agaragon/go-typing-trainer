---- MODULE Leilao ----
EXTENDS Naturals
VARIABLES lances, vencedor

Valores == {10, 20, 30}


Init == lances = {} /\ vencedor = 0

Lance == \E v \in Valores \ lances :
           /\ lances' = lances \cup {v}
           /\ vencedor' = IF v > vencedor THEN v ELSE vencedor

Encerra == lances = Valores /\ UNCHANGED <<lances, vencedor>>

Next == Lance \/ Encerra
====
