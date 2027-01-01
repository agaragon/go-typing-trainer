---- MODULE Peterson ----
EXTENDS Integers
VARIABLES flag, turn, pc

Procs == {0, 1}
Outro(p) == 1 - p

Init == /\ flag = [p \in Procs |-> FALSE]
        /\ turn = 0
        /\ pc = [p \in Procs |-> "ocioso"]

Quer(p) == /\ pc[p] = "ocioso"
           /\ flag' = [flag EXCEPT ![p] = TRUE]
           /\ pc' = [pc EXCEPT ![p] = "cede"]
           /\ UNCHANGED turn

Cede(p) == /\ pc[p] = "cede"
           /\ turn' = Outro(p)
           /\ pc' = [pc EXCEPT ![p] = "espera"]
           /\ UNCHANGED flag

Entra(p) == /\ pc[p] = "espera"
            /\ ~flag[Outro(p)] \/ turn = p
            /\ pc' = [pc EXCEPT ![p] = "critico"]
            /\ UNCHANGED <<flag, turn>>

Sai(p) == /\ pc[p] = "critico"
          /\ flag' = [flag EXCEPT ![p] = FALSE]
          /\ pc' = [pc EXCEPT ![p] = "ocioso"]
          /\ UNCHANGED turn

Next == \E p \in Procs : Quer(p) \/ Cede(p) \/ Entra(p) \/ Sai(p)
====
