---- MODULE Jarras ----
EXTENDS Naturals
VARIABLES pequena, grande

Min(a, b) == IF a < b THEN a ELSE b

Init == pequena = 0 /\ grande = 0

EnchePequena == pequena' = 3 /\ grande' = grande
EncheGrande == grande' = 5 /\ pequena' = pequena
EsvaziaPequena == pequena' = 0 /\ grande' = grande
EsvaziaGrande == grande' = 0 /\ pequena' = pequena

PequenaParaGrande ==
  LET v == Min(pequena, 5 - grande)
  IN /\ pequena' = pequena - v
     /\ grande' = grande + v - (IF v > 0 THEN 1 ELSE 0)

GrandeParaPequena ==
  LET v == Min(grande, 3 - pequena)
  IN /\ grande' = grande - v
     /\ pequena' = pequena + v

Next == \/ EnchePequena \/ EncheGrande
        \/ EsvaziaPequena \/ EsvaziaGrande
        \/ PequenaParaGrande \/ GrandeParaPequena
====
