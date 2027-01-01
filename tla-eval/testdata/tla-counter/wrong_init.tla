---- MODULE Contador ----
EXTENDS Naturals
VARIABLE x

Init == x = 1

Next == x' = IF x = 3 THEN 0 ELSE x + 1
====
