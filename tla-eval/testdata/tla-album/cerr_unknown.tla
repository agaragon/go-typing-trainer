---- MODULE Album ----
VARIABLE album

Figurinhas == {1, 2, 3}

Init == album = {}

Cola == \E f \in Figurinhas \ album : album' = album \cup {f}

Completo == album = Figurinhas /\ UNCHANGED album

Next == Cola \/ Completa
====
