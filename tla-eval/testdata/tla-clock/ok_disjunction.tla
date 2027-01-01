---- MODULE Relogio ----
EXTENDS Naturals
VARIABLE relogio
Init == relogio = <<0, 0>>
Minuto == relogio[2] = 0 /\ relogio' = <<relogio[1], 1>>
Hora == relogio[2] = 1 /\ relogio' = <<(relogio[1] + 1) % 3, 0>>
Next == Minuto \/ Hora
====
