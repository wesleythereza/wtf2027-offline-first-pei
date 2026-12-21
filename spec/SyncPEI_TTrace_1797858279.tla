---- MODULE SyncPEI_TTrace_1797858279 ----
EXTENDS Sequences, SyncPEI, TLCExt, Toolbox, Naturals, TLC

_expression ==
    LET SyncPEI_TEExpression == INSTANCE SyncPEI_TEExpression
    IN SyncPEI_TEExpression!expression
----

_trace ==
    LET SyncPEI_TETrace == INSTANCE SyncPEI_TETrace
    IN SyncPEI_TETrace!trace
----

_inv ==
    ~(
        TLCGet("level") = Len(_TETrace)
        /\
        chain = ([prof |-> <<"prof", 0>>, terap |-> <<"none", 0>>])
        /\
        resMemo = (<<"none", "none">>)
        /\
        resApplyCount = (<<0, 0>>)
        /\
        applied = ({<<"prof", 0>>})
        /\
        applyCount = ((<<"prof", 0>> :> 1 @@ <<"prof", 1>> :> 0 @@ <<"terap", 0>> :> 0 @@ <<"terap", 1>> :> 0))
        /\
        pending = ([prof |-> <<>>, terap |-> <<>>])
        /\
        memo = ((<<"prof", 0>> :> "applied" @@ <<"prof", 1>> :> "none" @@ <<"terap", 0>> :> "none" @@ <<"terap", 1>> :> "none"))
        /\
        losses = (1)
        /\
        version = (1)
        /\
        acked = ({<<"prof", 0>>})
        /\
        cRev = (1)
        /\
        lastDev = ("prof")
        /\
        lastOp = (<<"prof", 0>>)
        /\
        gen = ([prof |-> 1, terap |-> 0])
        /\
        resPending = ([valid |-> FALSE, rid |-> 0, id |-> 0, rev |-> 0, alts |-> {}])
        /\
        cOpen = (TRUE)
        /\
        preserved = ({<<"prof", 0>>})
        /\
        resN = (0)
        /\
        badRes = (FALSE)
        /\
        cAlts = ({<<"prof", 0>>})
        /\
        cId = (1)
        /\
        base = ([prof |-> 0, terap |-> 0])
    )
----

_init ==
    /\ applyCount = _TETrace[1].applyCount
    /\ preserved = _TETrace[1].preserved
    /\ resN = _TETrace[1].resN
    /\ cOpen = _TETrace[1].cOpen
    /\ lastOp = _TETrace[1].lastOp
    /\ applied = _TETrace[1].applied
    /\ pending = _TETrace[1].pending
    /\ cAlts = _TETrace[1].cAlts
    /\ chain = _TETrace[1].chain
    /\ losses = _TETrace[1].losses
    /\ cId = _TETrace[1].cId
    /\ resApplyCount = _TETrace[1].resApplyCount
    /\ version = _TETrace[1].version
    /\ badRes = _TETrace[1].badRes
    /\ base = _TETrace[1].base
    /\ cRev = _TETrace[1].cRev
    /\ lastDev = _TETrace[1].lastDev
    /\ acked = _TETrace[1].acked
    /\ resMemo = _TETrace[1].resMemo
    /\ gen = _TETrace[1].gen
    /\ memo = _TETrace[1].memo
    /\ resPending = _TETrace[1].resPending
----

_next ==
    /\ \E i,j \in DOMAIN _TETrace:
        /\ \/ /\ j = i + 1
              /\ i = TLCGet("level")
        /\ applyCount  = _TETrace[i].applyCount
        /\ applyCount' = _TETrace[j].applyCount
        /\ preserved  = _TETrace[i].preserved
        /\ preserved' = _TETrace[j].preserved
        /\ resN  = _TETrace[i].resN
        /\ resN' = _TETrace[j].resN
        /\ cOpen  = _TETrace[i].cOpen
        /\ cOpen' = _TETrace[j].cOpen
        /\ lastOp  = _TETrace[i].lastOp
        /\ lastOp' = _TETrace[j].lastOp
        /\ applied  = _TETrace[i].applied
        /\ applied' = _TETrace[j].applied
        /\ pending  = _TETrace[i].pending
        /\ pending' = _TETrace[j].pending
        /\ cAlts  = _TETrace[i].cAlts
        /\ cAlts' = _TETrace[j].cAlts
        /\ chain  = _TETrace[i].chain
        /\ chain' = _TETrace[j].chain
        /\ losses  = _TETrace[i].losses
        /\ losses' = _TETrace[j].losses
        /\ cId  = _TETrace[i].cId
        /\ cId' = _TETrace[j].cId
        /\ resApplyCount  = _TETrace[i].resApplyCount
        /\ resApplyCount' = _TETrace[j].resApplyCount
        /\ version  = _TETrace[i].version
        /\ version' = _TETrace[j].version
        /\ badRes  = _TETrace[i].badRes
        /\ badRes' = _TETrace[j].badRes
        /\ base  = _TETrace[i].base
        /\ base' = _TETrace[j].base
        /\ cRev  = _TETrace[i].cRev
        /\ cRev' = _TETrace[j].cRev
        /\ lastDev  = _TETrace[i].lastDev
        /\ lastDev' = _TETrace[j].lastDev
        /\ acked  = _TETrace[i].acked
        /\ acked' = _TETrace[j].acked
        /\ resMemo  = _TETrace[i].resMemo
        /\ resMemo' = _TETrace[j].resMemo
        /\ gen  = _TETrace[i].gen
        /\ gen' = _TETrace[j].gen
        /\ memo  = _TETrace[i].memo
        /\ memo' = _TETrace[j].memo
        /\ resPending  = _TETrace[i].resPending
        /\ resPending' = _TETrace[j].resPending

\* Uncomment the ASSUME below to write the states of the error trace
\* to the given file in Json format. Note that you can pass any tuple
\* to `JsonSerialize`. For example, a sub-sequence of _TETrace.
    \* ASSUME
    \*     LET J == INSTANCE Json
    \*         IN J!JsonSerialize("SyncPEI_TTrace_1797858279.json", _TETrace)

=============================================================================

 Note that you can extract this module `SyncPEI_TEExpression`
  to a dedicated file to reuse `expression` (the module in the 
  dedicated `SyncPEI_TEExpression.tla` file takes precedence 
  over the module `SyncPEI_TEExpression` below).

---- MODULE SyncPEI_TEExpression ----
EXTENDS Sequences, SyncPEI, TLCExt, Toolbox, Naturals, TLC

expression == 
    [
        \* To hide variables of the `SyncPEI` spec from the error trace,
        \* remove the variables below.  The trace will be written in the order
        \* of the fields of this record.
        applyCount |-> applyCount
        ,preserved |-> preserved
        ,resN |-> resN
        ,cOpen |-> cOpen
        ,lastOp |-> lastOp
        ,applied |-> applied
        ,pending |-> pending
        ,cAlts |-> cAlts
        ,chain |-> chain
        ,losses |-> losses
        ,cId |-> cId
        ,resApplyCount |-> resApplyCount
        ,version |-> version
        ,badRes |-> badRes
        ,base |-> base
        ,cRev |-> cRev
        ,lastDev |-> lastDev
        ,acked |-> acked
        ,resMemo |-> resMemo
        ,gen |-> gen
        ,memo |-> memo
        ,resPending |-> resPending
        
        \* Put additional constant-, state-, and action-level expressions here:
        \* ,_stateNumber |-> _TEPosition
        \* ,_applyCountUnchanged |-> applyCount = applyCount'
        
        \* Format the `applyCount` variable as Json value.
        \* ,_applyCountJson |->
        \*     LET J == INSTANCE Json
        \*     IN J!ToJson(applyCount)
        
        \* Lastly, you may build expressions over arbitrary sets of states by
        \* leveraging the _TETrace operator.  For example, this is how to
        \* count the number of times a spec variable changed up to the current
        \* state in the trace.
        \* ,_applyCountModCount |->
        \*     LET F[s \in DOMAIN _TETrace] ==
        \*         IF s = 1 THEN 0
        \*         ELSE IF _TETrace[s].applyCount # _TETrace[s-1].applyCount
        \*             THEN 1 + F[s-1] ELSE F[s-1]
        \*     IN F[_TEPosition - 1]
    ]

=============================================================================



Parsing and semantic processing can take forever if the trace below is long.
 In this case, it is advised to uncomment the module below to deserialize the
 trace from a generated binary file.

\*
\*---- MODULE SyncPEI_TETrace ----
\*EXTENDS IOUtils, SyncPEI, TLC
\*
\*trace == IODeserialize("SyncPEI_TTrace_1797858279.bin", TRUE)
\*
\*=============================================================================
\*

---- MODULE SyncPEI_TETrace ----
EXTENDS SyncPEI, TLC

trace == 
    <<
    ([chain |-> [prof |-> <<"none", 0>>, terap |-> <<"none", 0>>],resMemo |-> <<"none", "none">>,resApplyCount |-> <<0, 0>>,applied |-> {},applyCount |-> (<<"prof", 0>> :> 0 @@ <<"prof", 1>> :> 0 @@ <<"terap", 0>> :> 0 @@ <<"terap", 1>> :> 0),pending |-> [prof |-> <<>>, terap |-> <<>>],memo |-> (<<"prof", 0>> :> "none" @@ <<"prof", 1>> :> "none" @@ <<"terap", 0>> :> "none" @@ <<"terap", 1>> :> "none"),losses |-> 0,version |-> 0,acked |-> {},cRev |-> 0,lastDev |-> "none",lastOp |-> <<"none", 0>>,gen |-> [prof |-> 0, terap |-> 0],resPending |-> [valid |-> FALSE, rid |-> 0, id |-> 0, rev |-> 0, alts |-> {}],cOpen |-> FALSE,preserved |-> {},resN |-> 0,badRes |-> FALSE,cAlts |-> {},cId |-> 0,base |-> [prof |-> 0, terap |-> 0]]),
    ([chain |-> [prof |-> <<"prof", 0>>, terap |-> <<"none", 0>>],resMemo |-> <<"none", "none">>,resApplyCount |-> <<0, 0>>,applied |-> {},applyCount |-> (<<"prof", 0>> :> 0 @@ <<"prof", 1>> :> 0 @@ <<"terap", 0>> :> 0 @@ <<"terap", 1>> :> 0),pending |-> [prof |-> <<[base |-> 0, id |-> <<"prof", 0>>, prev |-> <<"none", 0>>]>>, terap |-> <<>>],memo |-> (<<"prof", 0>> :> "none" @@ <<"prof", 1>> :> "none" @@ <<"terap", 0>> :> "none" @@ <<"terap", 1>> :> "none"),losses |-> 0,version |-> 0,acked |-> {},cRev |-> 0,lastDev |-> "none",lastOp |-> <<"none", 0>>,gen |-> [prof |-> 1, terap |-> 0],resPending |-> [valid |-> FALSE, rid |-> 0, id |-> 0, rev |-> 0, alts |-> {}],cOpen |-> FALSE,preserved |-> {},resN |-> 0,badRes |-> FALSE,cAlts |-> {},cId |-> 0,base |-> [prof |-> 0, terap |-> 0]]),
    ([chain |-> [prof |-> <<"prof", 0>>, terap |-> <<"none", 0>>],resMemo |-> <<"none", "none">>,resApplyCount |-> <<0, 0>>,applied |-> {<<"prof", 0>>},applyCount |-> (<<"prof", 0>> :> 1 @@ <<"prof", 1>> :> 0 @@ <<"terap", 0>> :> 0 @@ <<"terap", 1>> :> 0),pending |-> [prof |-> <<[base |-> 0, id |-> <<"prof", 0>>, prev |-> <<"none", 0>>]>>, terap |-> <<>>],memo |-> (<<"prof", 0>> :> "applied" @@ <<"prof", 1>> :> "none" @@ <<"terap", 0>> :> "none" @@ <<"terap", 1>> :> "none"),losses |-> 1,version |-> 1,acked |-> {},cRev |-> 0,lastDev |-> "prof",lastOp |-> <<"prof", 0>>,gen |-> [prof |-> 1, terap |-> 0],resPending |-> [valid |-> FALSE, rid |-> 0, id |-> 0, rev |-> 0, alts |-> {}],cOpen |-> FALSE,preserved |-> {},resN |-> 0,badRes |-> FALSE,cAlts |-> {},cId |-> 0,base |-> [prof |-> 0, terap |-> 0]]),
    ([chain |-> [prof |-> <<"prof", 0>>, terap |-> <<"none", 0>>],resMemo |-> <<"none", "none">>,resApplyCount |-> <<0, 0>>,applied |-> {<<"prof", 0>>},applyCount |-> (<<"prof", 0>> :> 1 @@ <<"prof", 1>> :> 0 @@ <<"terap", 0>> :> 0 @@ <<"terap", 1>> :> 0),pending |-> [prof |-> <<>>, terap |-> <<>>],memo |-> (<<"prof", 0>> :> "applied" @@ <<"prof", 1>> :> "none" @@ <<"terap", 0>> :> "none" @@ <<"terap", 1>> :> "none"),losses |-> 1,version |-> 1,acked |-> {<<"prof", 0>>},cRev |-> 1,lastDev |-> "prof",lastOp |-> <<"prof", 0>>,gen |-> [prof |-> 1, terap |-> 0],resPending |-> [valid |-> FALSE, rid |-> 0, id |-> 0, rev |-> 0, alts |-> {}],cOpen |-> TRUE,preserved |-> {<<"prof", 0>>},resN |-> 0,badRes |-> FALSE,cAlts |-> {<<"prof", 0>>},cId |-> 1,base |-> [prof |-> 0, terap |-> 0]])
    >>
----


=============================================================================

---- CONFIG SyncPEI_TTrace_1797858279 ----
CONSTANTS
    Devices = { "prof" , "terap" }
    MaxEdits = 2
    MaxLoss = 2
    MaxRes = 2
    Memo = FALSE

INVARIANT
    _inv

CHECK_DEADLOCK
    \* CHECK_DEADLOCK off because of PROPERTY or INVARIANT above.
    FALSE

INIT
    _init

NEXT
    _next

CONSTANT
    _TETrace <- _trace

ALIAS
    _expression
=============================================================================
\* Generated on Mon Dec 21 10:04:39 BRT 2026