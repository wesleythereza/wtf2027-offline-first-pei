---------------------------- MODULE SyncPEI ----------------------------
(***************************************************************************)
(* Protocolo de reconciliação de uma unidade do PEI (uma meta), como em   *)
(* bench/reconcile.js e bench/pei_server.js:                               *)
(*  - cada edição leva opId, versão-base e opId anterior do mesmo          *)
(*    dispositivo (encadeamento);                                          *)
(*  - o servidor aplica a edição se o encadeamento (ou a versão-base)      *)
(*    confere; caso contrário abre um conflito explícito;                  *)
(*  - com a unidade em conflito, toda edição vira alternativa preservada;  *)
(*  - o revisor lê o conflito (id, rev) e envia uma resolução, aceita só   *)
(*    se o conflito não mudou desde a leitura;                             *)
(*  - respostas podem se perder; o cliente reenvia a mesma operação;       *)
(*  - Memo = TRUE: o servidor devolve o resultado memorizado de um opId    *)
(*    (ou resolutionId) já avaliado, sem reavaliar.                        *)
(* Abstrações: os valores dos campos não são modelados (só a identidade   *)
(* das operações); perda de requisição é omitida (equivale a não agir).    *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS Devices,   \* conjunto de dispositivos (cadeias)
          MaxEdits,  \* edições por dispositivo
          MaxLoss,   \* total de respostas perdidas no comportamento
          MaxRes,    \* total de leituras de conflito pelo revisor
          Memo,      \* memória de opId e de resolutionId no servidor
          Check      \* regra de aplicação: "both" (encadeamento; versão-base no início
                     \* da cadeia, como no servidor), "chain" (só encadeamento: o início
                     \* da cadeia é aplicado sem conferir a base) ou "base" (só versão-base)

None == <<"none", 0>>          \* opId nulo (tupla, para comparar com opIds)
OpIds == Devices \X (0..(MaxEdits - 1))
ResIds == 1..MaxRes
Results == {"none", "applied", "conflict"}
ResResults == {"none", "resolved", "stale"}

VARIABLES
  version, lastOp, lastDev,        \* estado da unidade no servidor
  cOpen, cId, cRev, cAlts,         \* conflito aberto
  memo, resMemo,                   \* primeiro resultado de cada opId e resolutionId
  applied, applyCount,             \* histórico de aplicações
  preserved,                       \* opIds já guardados como alternativa
  resApplyCount, badRes,           \* resoluções aplicadas; resolução que não viu tudo
  gen, chain, base, pending, acked,\* dispositivos
  losses,                          \* respostas perdidas até aqui
  resN, resPending,                \* revisor
  selfConf,                        \* conflito aberto contra a própria escrita anterior do dispositivo
  silentOW                         \* edição aplicada sobre escrita de outro autor que ela não viu

serverVars == <<version, lastOp, lastDev, cOpen, cId, cRev, cAlts, memo,
                applied, applyCount, preserved, selfConf, silentOW>>
resVars    == <<resMemo, resApplyCount, badRes, resN, resPending>>
devVars    == <<gen, chain, base>>
vars       == <<serverVars, resVars, devVars, pending, acked, losses>>

NoRes == [valid |-> FALSE, rid |-> 0, id |-> 0, rev |-> 0, alts |-> {}]

Init ==
  /\ version = 0 /\ lastOp = None /\ lastDev = "none"
  /\ cOpen = FALSE /\ cId = 0 /\ cRev = 0 /\ cAlts = {}
  /\ memo = [i \in OpIds |-> "none"]
  /\ resMemo = [r \in ResIds |-> "none"]
  /\ applied = {} /\ applyCount = [i \in OpIds |-> 0]
  /\ preserved = {}
  /\ resApplyCount = [r \in ResIds |-> 0] /\ badRes = FALSE
  /\ gen = [d \in Devices |-> 0]
  /\ chain = [d \in Devices |-> None]
  /\ base = [d \in Devices |-> 0]
  /\ pending = [d \in Devices |-> <<>>]
  /\ acked = {}
  /\ losses = 0
  /\ resN = 0 /\ resPending = NoRes
  /\ selfConf = FALSE
  /\ silentOW = FALSE

(* Um dispositivo offline cria uma edição sobre sua réplica. *)
Edit(d) ==
  /\ gen[d] < MaxEdits
  /\ LET op == [id |-> <<d, gen[d]>>, base |-> base[d], prev |-> chain[d]]
     IN /\ pending' = [pending EXCEPT ![d] = Append(@, op)]
        /\ chain' = [chain EXCEPT ![d] = op.id]
  /\ gen' = [gen EXCEPT ![d] = @ + 1]
  /\ UNCHANGED <<serverVars, resVars, base, acked, losses>>

First(m, i, r) == IF m[i] = "none" THEN [m EXCEPT ![i] = r] ELSE m

(* Regra de aplicação. "both" é a do servidor de referência. *)
Accept(op) ==
  CASE Check = "both"  -> IF op.prev # None THEN op.prev = lastOp ELSE op.base = version
    [] Check = "chain" -> IF op.prev # None THEN op.prev = lastOp ELSE TRUE
    [] Check = "base"  -> op.base = version

(* A edição foi escrita sobre o estado atual: continua a cadeia do próprio  *)
(* dispositivo (nada foi aplicado depois da edição anterior dele) ou parte  *)
(* da versão atual. Aplicar uma edição que não é Fresh sobre a escrita de   *)
(* outro autor (dispositivo ou revisor) é uma sobrescrita silenciosa.       *)
Fresh(op) == (op.prev # None /\ op.prev = lastOp) \/ op.base = version

(* O servidor avalia a operação no início da fila de d. Se lost, a     *)
(* resposta se perde e a operação continua na fila (será reenviada).   *)
Process(d, lost) ==
  /\ pending[d] # <<>>
  /\ lost => losses < MaxLoss
  /\ LET op == Head(pending[d]) IN
       /\ IF Memo /\ memo[op.id] # "none"
          THEN UNCHANGED serverVars                    \* reenvio atendido pela memória
          ELSE IF cOpen
          THEN /\ cAlts' = cAlts \cup {op.id}           \* unidade em revisão
               /\ cRev' = cRev + 1
               /\ preserved' = preserved \cup {op.id}
               /\ memo' = First(memo, op.id, "conflict")
               /\ UNCHANGED <<version, lastOp, lastDev, cOpen, cId, applied, applyCount, selfConf, silentOW>>
          ELSE IF Accept(op)
          THEN /\ version' = version + 1                \* aplicada
               /\ lastOp' = op.id /\ lastDev' = d
               /\ applied' = applied \cup {op.id}
               /\ applyCount' = [applyCount EXCEPT ![op.id] = @ + 1]
               /\ memo' = First(memo, op.id, "applied")
               /\ silentOW' = (silentOW \/ (~Fresh(op) /\ lastDev \notin {"none", d}))
               /\ UNCHANGED <<cOpen, cId, cRev, cAlts, preserved, selfConf>>
          ELSE /\ cOpen' = TRUE /\ cId' = cId + 1         \* abre conflito
               /\ selfConf' = (selfConf \/ (op.prev # None /\ op.prev = lastOp))
               /\ cRev' = 1 /\ cAlts' = {op.id}
               /\ preserved' = preserved \cup {op.id}
               /\ memo' = First(memo, op.id, "conflict")
               /\ UNCHANGED <<version, lastOp, lastDev, applied, applyCount, silentOW>>
       /\ IF lost
          THEN /\ losses' = losses + 1
               /\ UNCHANGED <<pending, acked>>
          ELSE /\ pending' = [pending EXCEPT ![d] = Tail(@)]
               /\ acked' = acked \cup {op.id}
               /\ UNCHANGED losses
  /\ UNCHANGED <<resVars, devVars>>

(* Com a fila vazia, o dispositivo atualiza a réplica a partir do servidor. *)
Pull(d) ==
  /\ pending[d] = <<>>
  /\ base' = [base EXCEPT ![d] = version]
  /\ chain' = [chain EXCEPT ![d] = None]
  /\ UNCHANGED <<serverVars, resVars, gen, pending, acked, losses>>

(* O revisor lê o conflito aberto (id, rev e alternativas visíveis). *)
ReadConflict ==
  /\ cOpen /\ ~resPending.valid /\ resN < MaxRes
  /\ resN' = resN + 1
  /\ resPending' = [valid |-> TRUE, rid |-> resN + 1, id |-> cId, rev |-> cRev, alts |-> cAlts]
  /\ UNCHANGED <<serverVars, resMemo, resApplyCount, badRes, devVars, pending, acked, losses>>

(* O revisor envia (ou reenvia) a resolução com o mesmo resolutionId. *)
SendResolution(lost) ==
  /\ resPending.valid
  /\ lost => losses < MaxLoss
  /\ LET r == resPending IN
       IF Memo /\ resMemo[r.rid] # "none"
       THEN UNCHANGED <<serverVars, resMemo, resApplyCount, badRes>>
       ELSE IF cOpen /\ cId = r.id /\ cRev = r.rev
       THEN /\ version' = version + 1 /\ lastOp' = <<"res", r.rid>> /\ lastDev' = "revisor"
            /\ cOpen' = FALSE /\ cAlts' = {}
            /\ badRes' = (badRes \/ (r.alts # cAlts))
            /\ resApplyCount' = [resApplyCount EXCEPT ![r.rid] = @ + 1]
            /\ resMemo' = First(resMemo, r.rid, "resolved")
            /\ UNCHANGED <<cId, cRev, memo, applied, applyCount, preserved, selfConf, silentOW>>
       ELSE /\ resMemo' = First(resMemo, r.rid, "stale")
            /\ UNCHANGED <<serverVars, resApplyCount, badRes>>
  /\ IF lost
     THEN /\ losses' = losses + 1 /\ UNCHANGED resPending
     ELSE /\ resPending' = NoRes /\ UNCHANGED losses
  /\ UNCHANGED <<resN, devVars, pending, acked>>

Next ==
  \/ \E d \in Devices : Edit(d) \/ Pull(d) \/ \E l \in BOOLEAN : Process(d, l)
  \/ ReadConflict
  \/ \E l \in BOOLEAN : SendResolution(l)

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
(* Invariantes *)

TypeOK ==
  /\ version \in Nat /\ cRev \in Nat /\ cId \in Nat
  /\ memo \in [OpIds -> Results] /\ resMemo \in [ResIds -> ResResults]
  /\ applied \subseteq OpIds /\ preserved \subseteq OpIds /\ acked \subseteq OpIds
  /\ losses \in 0..MaxLoss

(* Nenhuma edição é aplicada duas vezes. *)
NoDoubleApply == \A i \in OpIds : applyCount[i] <= 1

(* Toda edição confirmada ao dispositivo foi aplicada ou guardada como alternativa. *)
NoLostEdit == acked \subseteq (applied \cup preserved)

(* Nenhuma edição já aplicada volta como alternativa: um conflito contra *)
(* a própria escrita do dispositivo é um conflito falso.               *)
NoFalseConflict == applied \cap preserved = {}

(* Uma resolução só é aplicada se viu todas as alternativas do conflito. *)
StaleResolutionRejected == ~badRes

(* Uma edição encadeada à última aplicada nunca abre conflito contra a própria  *)
(* escrita anterior do dispositivo (papel do encadeamento: várias edições offline *)
(* em sequência sem conflitar consigo mesmo).                                     *)
NoSelfConflict == ~selfConf

(* Nenhuma edição é aplicada, sem conflito, sobre uma escrita de outro autor *)
(* (dispositivo ou revisor) que ela não viu: a edição concorrente é detectada. *)
NoSilentOverwrite == ~silentOW

(* Nenhuma resolução é aplicada duas vezes. *)
NoDoubleResolution == \A r \in ResIds : resApplyCount[r] <= 1
=============================================================================
