---- MODULE Porta ----
VARIABLE porta
Init == porta = [aberta |-> FALSE, trancada |-> FALSE]
Fechada == [aberta |-> FALSE, trancada |-> FALSE]
Next == \/ porta = Fechada /\ porta' = [porta EXCEPT !.aberta = TRUE]
        \/ porta.aberta /\ porta' = [porta EXCEPT !.aberta = FALSE]
        \/ porta = Fechada /\ porta' = [porta EXCEPT !.trancada = TRUE]
        \/ porta.trancada /\ ~porta.aberta /\ porta' = [porta EXCEPT !.trancada = FALSE]
====
