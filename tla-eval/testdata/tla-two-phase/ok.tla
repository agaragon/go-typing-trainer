---- MODULE DuasFases ----
VARIABLES rm, tm

RMs == {1, 2}

Init == /\ rm = [r \in RMs |-> "trabalhando"]
        /\ tm = "iniciado"

Prepara(r) == /\ tm = "iniciado"
              /\ rm[r] = "trabalhando"
              /\ rm' = [rm EXCEPT ![r] = "preparado"]
              /\ UNCHANGED tm

Desiste(r) == /\ rm[r] = "trabalhando"
              /\ rm' = [rm EXCEPT ![r] = "abortado"]
              /\ UNCHANGED tm

Confirma == /\ tm = "iniciado"
            /\ \A r \in RMs : rm[r] = "preparado"
            /\ tm' = "confirmado"
            /\ UNCHANGED rm

Aborta == /\ tm = "iniciado"
          /\ tm' = "abortado"
          /\ UNCHANGED rm

RMConfirma(r) == /\ tm = "confirmado"
                 /\ rm[r] = "preparado"
                 /\ rm' = [rm EXCEPT ![r] = "confirmado"]
                 /\ UNCHANGED tm

RMAborta(r) == /\ tm = "abortado"
               /\ rm[r] \in {"trabalhando", "preparado"}
               /\ rm' = [rm EXCEPT ![r] = "abortado"]
               /\ UNCHANGED tm

Terminou == /\ tm /= "iniciado"
            /\ \A r \in RMs : rm[r] \in {"confirmado", "abortado"}
            /\ UNCHANGED <<rm, tm>>

Next == \/ Confirma \/ Aborta \/ Terminou
        \/ \E r \in RMs : Prepara(r) \/ Desiste(r) \/ RMConfirma(r) \/ RMAborta(r)
====
