---- MODULE Semaforo ----
VARIABLE cor

Init == cor = "vermelho"

Next == \/ cor = "vermelho" /\ cor' = "verde"
        \/ cor = "verde"    /\ cor' = "amarelo"
        \/ cor = "amarelo"  /\ cor' = "vermelho"
====
