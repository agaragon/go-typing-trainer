---- MODULE Semaforo ----
VARIABLE cor
Init == cor = "vermelho"
Next == \/ cor' = IF cor = "vermelho" THEN "verde"
                  ELSE IF cor = "verde" THEN "amarelo"
                  ELSE "vermelho"
====
