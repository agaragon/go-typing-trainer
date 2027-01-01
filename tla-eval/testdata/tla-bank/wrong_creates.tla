---- MODULE Banco ----
EXTENDS Naturals
VARIABLES alice, bob

Init == alice = 5 /\ bob = 5

AliceParaBob == \E v \in 1..alice :
                  /\ alice' = alice - v
                  /\ bob' = bob + v

BobParaAlice == \E v \in 1..bob :
                  /\ bob' = bob - v
                  /\ alice' = alice + 2 * v

Next == AliceParaBob \/ BobParaAlice
====
