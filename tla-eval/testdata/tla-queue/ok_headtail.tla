---- MODULE Fila ----
EXTENDS Naturals, Sequences
VARIABLES fila, proxima
Init == fila = <<>> /\ proxima = 1
Next == \/ Len(fila) < 2 /\ proxima < 4 /\ fila' = fila \o <<proxima>> /\ proxima' = proxima + 1
        \/ Len(fila) > 0 /\ fila' = Tail(fila) /\ UNCHANGED proxima
        \/ proxima = 4 /\ Len(fila) = 0 /\ UNCHANGED <<fila, proxima>>
====
