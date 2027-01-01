---- MODULE Semaforo ----
VARIABLE cor

Init == cor = "verde"

Next == \/ cor = "vermelho" /\ cor' = "verde"
        \/ cor = "verde"    /\ cor' = "amarelo"
        \/ cor = "amarelo"  /\ cor' = "vermelho"
====
