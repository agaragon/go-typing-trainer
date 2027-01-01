---- MODULE Mutex ----
VARIABLE pc

Procs == {1, 2}

Init == pc = [p \in Procs |-> "ocioso"]

Pede(p) == pc[p] = "ocioso" /\ pc' = [pc EXCEPT ![p] = "esperando"]

Entra(p) == /\ pc[p] = "esperando"
            /\ \A q \in Procs : pc[q] /= "critico"
            /\ pc' = [pc EXCEPT ![p] = "critico"]

Sai(p) == pc[p] = "critico" /\ pc' = [pc EXCEPT ![p] = "ocioso"]

Next == \E p \in Procs : Pede(p) \/ Entra(p) \/ Sai(p)
====
