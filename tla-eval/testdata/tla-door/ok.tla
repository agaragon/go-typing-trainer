---- MODULE Porta ----
VARIABLE porta

Init == porta = [aberta |-> FALSE, trancada |-> FALSE]

Abre == ~porta.aberta /\ ~porta.trancada /\ porta' = [porta EXCEPT !.aberta = TRUE]
Fecha == porta.aberta /\ porta' = [porta EXCEPT !.aberta = FALSE]
Tranca == ~porta.aberta /\ ~porta.trancada /\ porta' = [porta EXCEPT !.trancada = TRUE]
Destranca == porta.trancada /\ porta' = [porta EXCEPT !.trancada = FALSE]

Next == Abre \/ Fecha \/ Tranca \/ Destranca
====
