---- MODULE Jarras ----
EXTENDS Naturals
VARIABLES pequena, grande
Init == pequena = 0 /\ grande = 0
Despeja(de, para, cap) == LET v == IF de < cap - para THEN de ELSE cap - para IN <<de - v, para + v>>
Next == \/ pequena' = 3 /\ UNCHANGED grande
        \/ grande' = 5 /\ UNCHANGED pequena
        \/ pequena' = 0 /\ UNCHANGED grande
        \/ grande' = 0 /\ UNCHANGED pequena
        \/ LET r == Despeja(pequena, grande, 5) IN pequena' = r[1] /\ grande' = r[2]
        \/ LET r == Despeja(grande, pequena, 3) IN grande' = r[1] /\ pequena' = r[2]
====
