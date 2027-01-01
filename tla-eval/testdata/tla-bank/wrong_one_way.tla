---- MODULE Banco ----
EXTENDS Naturals
VARIABLES alice, bob

Init == alice = 5 /\ bob = 5

AliceParaBob == \E v \in 1..alice :
                  /\ alice' = alice - v
                  /\ bob' = bob + v

BobParaAlice == \E v \in 1..bob :
                  /\ bob' = bob - v
                  /\ alice' = alice + v

Next == BobParaAlice \/ (alice = 10 /\ UNCHANGED <<alice, bob>>)
====
