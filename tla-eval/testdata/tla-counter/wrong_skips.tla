---- MODULE Contador ----
EXTENDS Naturals
VARIABLE x

Init == x = 0

Next == x' = IF x >= 2 THEN 0 ELSE x + 2
====
