--------------------------- MODULE SyncPEITrace ---------------------------
(***************************************************************************)
(* Validação de traços do servidor real (bench/pei_server.js --trace)    *)
(* contra a lógica de servidor de SyncPEI, à maneira de Cirstea et al.    *)
(* (SEFM 2024). Cada evento observado precisa ser exatamente o passo que  *)
(* a especificação permite a partir do estado abstrato corrente; na       *)
(* primeira divergência nenhuma ação fica habilitada e o TLC acusa        *)
(* deadlock. Os traços de vários ensaios são verificados em sequência,    *)
(* com o estado reiniciado no início de cada ensaio.                      *)
(* Lado do servidor apenas: o comportamento dos dispositivos e da rede é *)
(* o que produziu as entradas observadas.                                 *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets, TraceData

CONSTANTS Memo, Gc   \* Gc: coleta da memória com cerca por marca d'água (pei_server.js --gc=watermark)

Units == {"m1", "m2"}
NoOp == ""

VARIABLES j, i,                              \* ensaio e evento correntes
          version, lastOp, cOpen, cId, cRev, nextC,
          memo, resMemo, applied, preserved, wm

vars == <<j, i, version, lastOp, cOpen, cId, cRev, nextC, memo, resMemo, applied, preserved, wm>>

Reset ==
  /\ version = [u \in Units |-> 0] /\ lastOp = [u \in Units |-> NoOp]
  /\ cOpen = [u \in Units |-> FALSE] /\ cId = [u \in Units |-> 0] /\ cRev = [u \in Units |-> 0]
  /\ nextC = 1 /\ memo = {} /\ resMemo = {} /\ applied = {} /\ preserved = {}
  /\ wm = [d \in Devs |-> 0]

ResetP ==
  /\ version' = [u \in Units |-> 0] /\ lastOp' = [u \in Units |-> NoOp]
  /\ cOpen' = [u \in Units |-> FALSE] /\ cId' = [u \in Units |-> 0] /\ cRev' = [u \in Units |-> 0]
  /\ nextC' = 1 /\ memo' = {} /\ resMemo' = {} /\ applied' = {} /\ preserved' = {}
  /\ wm' = [d \in Devs |-> 0]

Init == j = 1 /\ i = 1 /\ Reset

E == Traces[j][i]
Rec(m, k) == {r[2] : r \in {x \in m : x[1] = k}}      \* resultados memorizados de k
OpSeq == IF "seq" \in DOMAIN E THEN E.seq ELSE 0
Fenced == Gc /\ E.k = "op" /\ OpSeq < wm[E.dev]

(* Reenvio respondido pela memória: o resultado é o primeiro registrado. *)
OpReplay ==
  /\ E.k = "op" /\ ~Fenced /\ Memo /\ Rec(memo, E.opId) # {}
  /\ E.replay /\ {E.result} = Rec(memo, E.opId)
  /\ i' = i + 1
  /\ UNCHANGED <<j, version, lastOp, cOpen, cId, cRev, nextC, memo, resMemo, applied, preserved, wm>>

(* Operação abaixo da marca d'água: descartada sem avaliação (cerca). *)
OpFenced ==
  /\ Fenced /\ E.result = "fenced"
  /\ i' = i + 1
  /\ UNCHANGED <<j, version, lastOp, cOpen, cId, cRev, nextC, memo, resMemo, applied, preserved, wm>>

(* O servidor aprende a marca d'água informada e coleta a memória. *)
Learn ==
  /\ E.k = "learn" /\ Gc /\ E.wm > wm[E.dev]
  /\ wm' = [wm EXCEPT ![E.dev] = E.wm]
  /\ memo' = {x \in memo : ~(x[3] = E.dev /\ x[4] < E.wm)}
  /\ i' = i + 1
  /\ UNCHANGED <<j, version, lastOp, cOpen, cId, cRev, nextC, resMemo, applied, preserved>>

(* Tamanho da memória viva informado pelo servidor ao fim da requisição. *)
MemoSize ==
  /\ E.k = "memo" /\ Gc
  /\ i' = i + 1
  /\ UNCHANGED <<j, version, lastOp, cOpen, cId, cRev, nextC, memo, resMemo, applied, preserved, wm>>

(* Avaliação de uma operação nova (ou de qualquer operação, sem memória). *)
OpEval ==
  /\ E.k = "op" /\ ~Fenced /\ ~E.replay /\ (Memo => Rec(memo, E.opId) = {})
  /\ LET u == E.unit IN
     IF cOpen[u]
     THEN /\ E.result = "conflict" /\ E.cid = cId[u]
          /\ cRev' = [cRev EXCEPT ![u] = @ + 1]
          /\ preserved' = preserved \cup {E.opId}
          /\ memo' = memo \cup {<<E.opId, "conflict", E.dev, OpSeq>>}
          /\ UNCHANGED <<version, lastOp, cOpen, cId, nextC, applied>>
     ELSE IF (IF E.prev # NoOp THEN E.prev = lastOp[u] ELSE E.base = version[u])
     THEN /\ E.result = "applied"
          /\ version' = [version EXCEPT ![u] = @ + 1] /\ lastOp' = [lastOp EXCEPT ![u] = E.opId]
          /\ applied' = applied \cup {E.opId}
          /\ memo' = memo \cup {<<E.opId, "applied", E.dev, OpSeq>>}
          /\ UNCHANGED <<cOpen, cId, cRev, nextC, preserved>>
     ELSE /\ E.result = "conflict" /\ E.cid = nextC
          /\ cOpen' = [cOpen EXCEPT ![u] = TRUE] /\ cId' = [cId EXCEPT ![u] = nextC]
          /\ cRev' = [cRev EXCEPT ![u] = 1] /\ nextC' = nextC + 1
          /\ preserved' = preserved \cup {E.opId}
          /\ memo' = memo \cup {<<E.opId, "conflict", E.dev, OpSeq>>}
          /\ UNCHANGED <<version, lastOp, applied>>
  /\ i' = i + 1 /\ UNCHANGED <<j, resMemo, wm>>

ResReplay ==
  /\ E.k = "res" /\ Memo /\ Rec(resMemo, E.rid) # {}
  /\ E.replay /\ {E.result} = Rec(resMemo, E.rid)
  /\ i' = i + 1
  /\ UNCHANGED <<j, version, lastOp, cOpen, cId, cRev, nextC, memo, resMemo, applied, preserved, wm>>

ResEval ==
  /\ E.k = "res" /\ ~E.replay /\ (Memo => Rec(resMemo, E.rid) = {})
  /\ LET u == E.unit IN
     IF cOpen[u] /\ cId[u] = E.cid /\ cRev[u] = E.rev
     THEN /\ E.result = "resolved"
          /\ version' = [version EXCEPT ![u] = @ + 1]
          /\ lastOp' = [lastOp EXCEPT ![u] = "res"]
          /\ cOpen' = [cOpen EXCEPT ![u] = FALSE]
          /\ resMemo' = resMemo \cup {<<E.rid, "resolved">>}
          /\ UNCHANGED <<cId, cRev, nextC, memo, applied, preserved>>
     ELSE /\ E.result = "stale"
          /\ resMemo' = resMemo \cup {<<E.rid, "stale">>}
          /\ UNCHANGED <<version, lastOp, cOpen, cId, cRev, nextC, memo, applied, preserved>>
  /\ i' = i + 1 /\ UNCHANGED <<j, wm>>

(* Fim de um ensaio: passa ao próximo com o estado reiniciado. *)
NextTrial ==
  /\ i = Len(Traces[j]) + 1 /\ j < Len(Traces)
  /\ j' = j + 1 /\ i' = 1 /\ ResetP

Done == i = Len(Traces[j]) + 1 /\ j = Len(Traces) /\ UNCHANGED vars

Next ==
  \/ (i <= Len(Traces[j]) /\ (OpReplay \/ OpEval \/ OpFenced \/ Learn \/ MemoSize \/ ResReplay \/ ResEval))
  \/ NextTrial
  \/ Done

Spec == Init /\ [][Next]_vars

(* O mesmo invariante do modelo, avaliado sobre o comportamento observado. *)
NoFalseConflict == applied \cap preserved = {}
(* Com coleta, a memória só guarda operações acima da marca d'água (como MemoBounded em SyncPEIx). *)
MemoBounded == Gc => \A x \in memo : x[4] >= wm[x[3]]
=============================================================================
