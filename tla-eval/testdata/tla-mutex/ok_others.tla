---- MODULE Mutex ----
VARIABLE pc
Procs == {1, 2}
Init == pc = [p \in Procs |-> "ocioso"]
Livre == \A q \in Procs : pc[q] # "critico"
Next == \E p \in Procs :
          \/ pc[p] = "ocioso" /\ pc' = [pc EXCEPT ![p] = "esperando"]
          \/ pc[p] = "esperando" /\ Livre /\ pc' = [pc EXCEPT ![p] = "critico"]
          \/ pc[p] = "critico" /\ pc' = [pc EXCEPT ![p] = "ocioso"]
====
