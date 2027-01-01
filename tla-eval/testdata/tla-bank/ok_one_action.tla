---- MODULE Banco ----
EXTENDS Integers
VARIABLES alice, bob
Init == alice = 5 /\ bob = 5
Next == \E v \in -bob..alice :
          /\ v /= 0
          /\ alice' = alice - v
          /\ bob' = bob + v
====
