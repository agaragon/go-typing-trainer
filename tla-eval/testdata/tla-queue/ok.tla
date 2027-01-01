---- MODULE Fila ----
EXTENDS Naturals, Sequences
VARIABLES fila, proxima

Init == fila = <<>> /\ proxima = 1

Envia == /\ Len(fila) < 2
         /\ proxima <= 3
         /\ fila' = Append(fila, proxima)
         /\ proxima' = proxima + 1

Recebe == /\ fila /= <<>>
          /\ fila' = Tail(fila)
          /\ UNCHANGED proxima

Fim == /\ proxima = 4
       /\ fila = <<>>
       /\ UNCHANGED <<fila, proxima>>

Next == Envia \/ Recebe \/ Fim
====
