---------------------------- MODULE SyncPEIx ----------------------------
(***************************************************************************)
(* Extensão de SyncPEI (que continua inalterado para os modelos m1–m5).  *)
(* Acrescenta:                                                            *)
(*  - envio, processamento e resposta como passos separados; o servidor  *)
(*    processa uma requisição por vez (trava `busy`), como na transação  *)
(*    do servidor real;                                                   *)
(*  - Batch: a requisição leva uma operação (FALSE) ou toda a fila do    *)
(*    dispositivo no momento do envio (TRUE);                             *)
(*  - perda de requisição antes de chegar ao servidor;                    *)
(*  - cópias atrasadas: uma requisição pode deixar uma cópia na rede que *)
(*    chega ao servidor mais tarde, com a resposta descartada;           *)
(*  - coleta da memória de opIds (Gc): "none" = memória sem limite;       *)
(*    "ack" = o servidor apaga o memo das operações que o dispositivo    *)
(*    informou ter recebido; "watermark" = idem, e passa a descartar sem *)
(*    avaliar qualquer operação abaixo da marca d'água do dispositivo.   *)
(*    O dispositivo informa a marca (quantas respostas recebeu) em cada  *)
(*    requisição; a memória de resoluções não é coletada;                *)
(*  - equidade fraca nas ações do dispositivo, do servidor e do revisor, *)
(*    para verificar vivacidade.                                          *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS Devices, MaxEdits, MaxLoss, MaxRes, MaxDup, Memo, Batch, Gc

None == <<"none", 0>>
OpIds == Devices \X (0..(MaxEdits - 1))
ResIds == 1..MaxRes
Results == {"none", "applied", "conflict"}
ResResults == {"none", "resolved", "stale"}

VARIABLES
  version, lastOp, lastDev, cOpen, cId, cRev, cAlts,   \* unidade no servidor
  memo, resMemo, wm,                                   \* memórias e marca d'água
  applied, applyCount, preserved,                      \* histórico
  resApplyCount, badRes,
  busy, sent, cur, sentRep,                            \* requisições em curso
  stale, dups,                                         \* cópias atrasadas na rede
  gen, chain, base, rcv,                               \* dispositivos
  pending, acked, losses,
  resN, resPending                                     \* revisor

srv     == <<version, lastOp, lastDev, cOpen, cId, cRev, cAlts, memo,
             applied, applyCount, preserved>>
resVars == <<resMemo, resApplyCount, badRes, resN, resPending>>
devVars == <<gen, chain, base>>
reqVars == <<busy, sent, cur, sentRep>>
vars    == <<srv, resVars, devVars, reqVars, wm, stale, dups, rcv, pending, acked, losses>>

NoRes == [valid |-> FALSE, rid |-> 0, id |-> 0, rev |-> 0, alts |-> {}]

Init ==
  /\ version = 0 /\ lastOp = None /\ lastDev = "none"
  /\ cOpen = FALSE /\ cId = 0 /\ cRev = 0 /\ cAlts = {}
  /\ memo = [i \in OpIds |-> "none"] /\ resMemo = [r \in ResIds |-> "none"]
  /\ wm = [d \in Devices |-> 0]
  /\ applied = {} /\ applyCount = [i \in OpIds |-> 0] /\ preserved = {}
  /\ resApplyCount = [r \in ResIds |-> 0] /\ badRes = FALSE
  /\ busy = "none"
  /\ sent = [d \in Devices |-> 0] /\ cur = [d \in Devices |-> 0] /\ sentRep = [d \in Devices |-> 0]
  /\ stale = {} /\ dups = 0
  /\ gen = [d \in Devices |-> 0] /\ chain = [d \in Devices |-> None]
  /\ base = [d \in Devices |-> 0] /\ rcv = [d \in Devices |-> 0]
  /\ pending = [d \in Devices |-> <<>>] /\ acked = {} /\ losses = 0
  /\ resN = 0 /\ resPending = NoRes

First(m, i, r) == IF m[i] = "none" THEN [m EXCEPT ![i] = r] ELSE m

(* Avaliação de uma operação pelo servidor (igual a SyncPEI!Process). *)
Eval(op) ==
  IF Memo /\ memo[op.id] # "none"
  THEN UNCHANGED srv
  ELSE IF cOpen
  THEN /\ cAlts' = cAlts \cup {op.id} /\ cRev' = cRev + 1
       /\ preserved' = preserved \cup {op.id}
       /\ memo' = First(memo, op.id, "conflict")
       /\ UNCHANGED <<version, lastOp, lastDev, cOpen, cId, applied, applyCount>>
  ELSE IF (IF op.prev # None THEN op.prev = lastOp ELSE op.base = version)
  THEN /\ version' = version + 1 /\ lastOp' = op.id /\ lastDev' = op.id[1]
       /\ applied' = applied \cup {op.id}
       /\ applyCount' = [applyCount EXCEPT ![op.id] = @ + 1]
       /\ memo' = First(memo, op.id, "applied")
       /\ UNCHANGED <<cOpen, cId, cRev, cAlts, preserved>>
  ELSE /\ cOpen' = TRUE /\ cId' = cId + 1 /\ cRev' = 1 /\ cAlts' = {op.id}
       /\ preserved' = preserved \cup {op.id}
       /\ memo' = First(memo, op.id, "conflict")
       /\ UNCHANGED <<version, lastOp, lastDev, applied, applyCount>>

Edit(d) ==
  /\ gen[d] < MaxEdits
  /\ LET op == [id |-> <<d, gen[d]>>, base |-> base[d], prev |-> chain[d]]
     IN /\ pending' = [pending EXCEPT ![d] = Append(@, op)]
        /\ chain' = [chain EXCEPT ![d] = op.id]
  /\ gen' = [gen EXCEPT ![d] = @ + 1]
  /\ UNCHANGED <<srv, resVars, base, reqVars, wm, stale, dups, rcv, acked, losses>>

(* O dispositivo envia uma requisição; dup: a rede guarda uma cópia atrasada. *)
Send(d, dup) ==
  /\ sent[d] = 0 /\ pending[d] # <<>>
  /\ sent' = [sent EXCEPT ![d] = IF Batch THEN Len(pending[d]) ELSE 1]
  /\ sentRep' = [sentRep EXCEPT ![d] = rcv[d]]
  /\ IF dup
     THEN /\ dups < MaxDup /\ dups' = dups + 1
          /\ stale' = stale \cup {[dev |-> d, op |-> pending[d][IF Batch THEN Len(pending[d]) ELSE 1]]}
     ELSE UNCHANGED <<dups, stale>>
  /\ UNCHANGED <<srv, resVars, devVars, busy, cur, wm, rcv, pending, acked, losses>>

(* A requisição se perde antes de chegar ao servidor. *)
DropRequest(d) ==
  /\ sent[d] > 0 /\ cur[d] = 0 /\ busy # d /\ losses < MaxLoss
  /\ sent' = [sent EXCEPT ![d] = 0] /\ losses' = losses + 1
  /\ UNCHANGED <<srv, resVars, devVars, busy, cur, sentRep, wm, stale, dups, rcv, pending, acked>>

(* O servidor lê a marca d'água informada e coleta a memória. *)
Learn(d) ==
  /\ sent[d] > 0 /\ sentRep[d] > wm[d]
  /\ wm' = [wm EXCEPT ![d] = sentRep[d]]
  /\ IF Gc = "none" THEN UNCHANGED memo
     ELSE memo' = [i \in OpIds |-> IF i[1] = d /\ i[2] < sentRep[d] THEN "none" ELSE memo[i]]
  /\ UNCHANGED <<version, lastOp, lastDev, cOpen, cId, cRev, cAlts, applied, applyCount, preserved,
                 resVars, devVars, reqVars, stale, dups, rcv, pending, acked, losses>>

(* O servidor avalia a próxima operação da requisição de d. *)
ServerStep(d) ==
  /\ sent[d] > 0 /\ cur[d] < sent[d] /\ busy \in {"none", d}
  /\ busy' = d
  /\ Eval(pending[d][cur[d] + 1])
  /\ cur' = [cur EXCEPT ![d] = @ + 1]
  /\ UNCHANGED <<resVars, devVars, sent, sentRep, wm, stale, dups, rcv, pending, acked, losses>>

(* O servidor responde; a resposta pode se perder. *)
Respond(d, lost) ==
  /\ sent[d] > 0 /\ cur[d] = sent[d] /\ busy = d
  /\ lost => losses < MaxLoss
  /\ busy' = "none"
  /\ IF lost
     THEN /\ losses' = losses + 1 /\ UNCHANGED <<pending, acked, rcv>>
     ELSE /\ acked' = acked \cup {pending[d][k].id : k \in 1..sent[d]}
          /\ pending' = [pending EXCEPT ![d] = SubSeq(@, sent[d] + 1, Len(@))]
          /\ rcv' = [rcv EXCEPT ![d] = @ + sent[d]]
          /\ UNCHANGED losses
  /\ sent' = [sent EXCEPT ![d] = 0] /\ cur' = [cur EXCEPT ![d] = 0]
  /\ UNCHANGED <<srv, resVars, devVars, sentRep, wm, stale, dups>>

(* Uma cópia atrasada chega ao servidor; a resposta é descartada. *)
DeliverStale(s) ==
  /\ s \in stale /\ busy = "none"
  /\ stale' = stale \ {s}
  /\ IF Gc = "watermark" /\ s.op.id[2] < wm[s.dev]
     THEN UNCHANGED srv                                   \* cerca: abaixo da marca, descarta
     ELSE Eval(s.op)
  /\ UNCHANGED <<resVars, devVars, reqVars, wm, dups, rcv, pending, acked, losses>>

Pull(d) ==
  /\ pending[d] = <<>> /\ sent[d] = 0
  /\ base' = [base EXCEPT ![d] = version] /\ chain' = [chain EXCEPT ![d] = None]
  /\ UNCHANGED <<srv, resVars, gen, reqVars, wm, stale, dups, rcv, pending, acked, losses>>

ReadConflict ==
  /\ cOpen /\ ~resPending.valid /\ resN < MaxRes
  /\ resN' = resN + 1
  /\ resPending' = [valid |-> TRUE, rid |-> resN + 1, id |-> cId, rev |-> cRev, alts |-> cAlts]
  /\ UNCHANGED <<srv, resMemo, resApplyCount, badRes, devVars, reqVars, wm, stale, dups, rcv, pending, acked, losses>>

SendResolution(lost) ==
  /\ resPending.valid /\ busy = "none"
  /\ lost => losses < MaxLoss
  /\ LET r == resPending IN
       IF Memo /\ resMemo[r.rid] # "none"
       THEN UNCHANGED <<srv, resMemo, resApplyCount, badRes>>
       ELSE IF cOpen /\ cId = r.id /\ cRev = r.rev
       THEN /\ version' = version + 1 /\ lastOp' = <<"res", r.rid>> /\ lastDev' = "revisor"
            /\ cOpen' = FALSE /\ cAlts' = {}
            /\ badRes' = (badRes \/ (r.alts # cAlts))
            /\ resApplyCount' = [resApplyCount EXCEPT ![r.rid] = @ + 1]
            /\ resMemo' = First(resMemo, r.rid, "resolved")
            /\ UNCHANGED <<cId, cRev, memo, applied, applyCount, preserved>>
       ELSE /\ resMemo' = First(resMemo, r.rid, "stale")
            /\ UNCHANGED <<srv, resApplyCount, badRes>>
  /\ IF lost THEN losses' = losses + 1 /\ UNCHANGED resPending
     ELSE resPending' = NoRes /\ UNCHANGED losses
  /\ UNCHANGED <<resN, devVars, reqVars, wm, stale, dups, rcv, pending, acked>>

Next ==
  \/ \E d \in Devices :
       \/ Edit(d) \/ Pull(d) \/ DropRequest(d) \/ Learn(d) \/ ServerStep(d)
       \/ \E b \in BOOLEAN : Send(d, b) \/ Respond(d, b)
  \/ \E s \in stale : DeliverStale(s)
  \/ ReadConflict
  \/ \E l \in BOOLEAN : SendResolution(l)

Spec == Init /\ [][Next]_vars

(* Equidade fraca: o dispositivo envia o que tem na fila, o servidor     *)
(* processa e responde, e o revisor lê e resolve conflitos abertos.      *)
(* As perdas são limitadas por MaxLoss; edições e pulls não são forçados.*)
FairSpec ==
  /\ Spec
  /\ \A d \in Devices :
       /\ WF_vars(Send(d, FALSE))
       /\ WF_vars(ServerStep(d))
       /\ WF_vars(\E b \in BOOLEAN : Respond(d, b))
  /\ WF_vars(ReadConflict)
  /\ WF_vars(\E l \in BOOLEAN : SendResolution(l))

-----------------------------------------------------------------------------
TypeOK ==
  /\ memo \in [OpIds -> Results] /\ resMemo \in [ResIds -> ResResults]
  /\ applied \subseteq OpIds /\ preserved \subseteq OpIds /\ acked \subseteq OpIds
  /\ losses \in 0..MaxLoss /\ dups \in 0..MaxDup
  /\ busy \in Devices \cup {"none"}

NoDoubleApply == \A i \in OpIds : applyCount[i] <= 1
NoLostEdit == acked \subseteq (applied \cup preserved)
NoFalseConflict == applied \cap preserved = {}
StaleResolutionRejected == ~badRes
NoDoubleResolution == \A r \in ResIds : resApplyCount[r] <= 1

(* Com coleta, o servidor só guarda memo de operações acima da marca d'água. *)
MemoBounded == Gc # "none" => \A i \in OpIds : memo[i] # "none" => i[2] >= wm[i[1]]

(* Vivacidade: toda fila esvazia e todo conflito acaba resolvido. *)
Drained == <>[](\A d \in Devices : pending[d] = <<>> /\ sent[d] = 0)
ConflictsClose == <>[](~cOpen)
AllAcked == <>[](acked = {i \in OpIds : i[2] < gen[i[1]]})
=============================================================================
