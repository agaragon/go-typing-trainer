---- MODULE Album ----
VARIABLE album
Figurinhas == {1, 2, 3}
Init == album = {}
Next == \/ \E f \in Figurinhas : f \notin album /\ album' = album \cup {f}
        \/ album = Figurinhas /\ UNCHANGED album
====
