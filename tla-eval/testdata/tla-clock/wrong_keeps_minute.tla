---- MODULE Relogio ----
EXTENDS Naturals
VARIABLE relogio

Init == relogio = <<0, 0>>

Next == LET h == relogio[1]
            m == relogio[2]
        IN relogio' = IF m < 1 THEN <<h, m + 1>>
                      ELSE <<(h + 1) % 3, m>>
====
