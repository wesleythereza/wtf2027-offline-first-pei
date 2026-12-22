<!--
DRAFT for WTF 2027 (SBRC workshop). SBC template, English.
Every number below is a {{KEY}} filled by render.py from values.json (built by build_values.py from the result files).
Do not type numbers by hand. v6 answers the two pre-submission reviews of v5 (22/12/2026): field experiments moved to
future work; base-version/chaining ablations; RIFL; fence ablation in the server; MV semantic difference; paired H5.4;
number of goals in the review-cost model; emulator denominators and scope.
Relationship to the ERI-GO 2026 paper: this is an extension. It must cite it, say so in the introduction and in the
submission form, and not reuse its tables. Check the call's rule on previously published regional papers.
-->

# Retries, Versions and Reviews: Model Checking and Measuring an Offline-First Reconciliation Protocol for Individualized Education Plans

Wesley Barbosa Thereza¹, Pedro Antônio Carvalho Bastos¹, Ubirajara Martin Coelho¹ <!-- confirm author list -->

¹Universidade do Estado de Mato Grosso (UNEMAT) – Alto Araguaia, MT – Brazil

**Abstract.** Apps for autistic children must keep activity records and the individualized education plan (PEI) consistent across devices under intermittent connectivity. Model checking our earlier protocol in TLA+, with ablations, shows that the base-version check prevents double application, chaining prevents self-conflicts among offline edits, and the server memo prevents false conflicts after lost acknowledgements; the memo can be pruned only behind a per-device watermark fence. A multi-value register matches it once message granularity is equalized. With two professionals and co-editing probability {{META_P}}, {{E6_VERM_P5_K2}}% of rounds need review with two goals and {{E6G_G10_K2_P5_VERM}}% with ten. On an Android emulator, the app's record path lost nothing when killed.

## 1. Introduction

Structured teaching of autistic children relies on recording every trial, and those records drive the review of the individualized education plan (PEI), a document written jointly by teachers and therapists [Cooper et al. 2020]. Brazilian schools, rural ones in particular, often lack reliable Internet access for pedagogical use [CGI.br 2026]. An app that loses a record, duplicates it, or silently drops one professional's edit to the plan distorts the data the team uses to decide what to teach next.

In earlier work [Thereza et al. 2026] we proposed a synchronization core with two paths (Section 2): a transactional outbox with idempotent insertion for immutable activity records, and, for the PEI, per-goal versions with operation chaining, explicit conflicts that keep every alternative, guarded reviewer resolutions and a server-side memo of operation outcomes. A seeded fault-injection testbed showed no lost or duplicated records in {{ERIGO_RUNS_V3}} runs and no lost PEI edits in {{ERIGO_PEI_TRIALS}} HTTP trials. This paper reuses that protocol and its raw data; the model, the ablations, the CRDT comparison, the review-cost analysis and the Android runs are new, and one earlier conclusion is corrected (Section 5.1).

That evaluation left three questions open. Which mechanism prevents which failure? Is a bespoke protocol needed at all, given that a multi-value register CRDT [Shapiro et al. 2011b] also preserves concurrent values without a memo? And what does goal-level reconciliation cost in human reviews?

None of the mechanisms is new: outboxes, idempotency records, optimistic concurrency and multi-value registers are established, the watermark fence we verify is the one RIFL uses for exactly-once RPCs [Lee et al. 2015], and local-first work already argues that the unit of conflict should follow semantic dependencies [Schiefer et al. 2022, Semenov and Aksenov 2026]. The contributions are analytical:

- a TLA+ specification of the protocol, checked within finite bounds, with ablations that assign each failure to one mechanism, batched requests, delayed duplicates, liveness, and validation against {{TRACE_EVENTS_OK}} server events of the implementation (Section 4);
- a paired comparison with a per-goal multi-value register, with the semantic difference that separates them (Section 5.2);
- an exact model of the share of synchronization rounds that need human review, by co-editing probability, team size and number of goals (Section 5.3);
- a corrected reanalysis of the earlier results, a run of the shared core under the full testbed, and a run of the app's record path on an Android emulator under process kills and network faults (Sections 5.1 and 6).

The hypotheses of Sections 5 and 6 were preregistered; the model extensions, the ablations and the trace validation were added later and are reported as verification results. Field experiments on physical devices, school networks and power cuts were preregistered but not run, and are left to future work (Section 9).

## 2. System model and protocol

We summarize the protocol of [Thereza et al. 2026] only as far as the new results need it.

**System model.** A small team (a teacher and one to three therapists) shares one child's PEI. Each professional uses one device. Devices are crash-recovery with durable local storage (SQLite in WAL mode with `synchronous=FULL`); the server is crash-recovery with a durable database. The network may drop requests, drop responses, delay messages and be unavailable for long periods; it does not corrupt or forge messages. Clocks are not trusted for ordering. All devices synchronize through one server.

**Records.** Each record receives a UUID and a per-device sequence number and is written to the local database and to the outbox in the same transaction. The server inserts by UUID under a UNIQUE constraint and orders by (device, sequence).

**PEI.** The unit of reconciliation is the goal. An edit carries `(opId, baseVersion, prevOpId)`, where `prevOpId` is the device's previous edit to that goal since its last refresh. The server applies an edit if `prevOpId` equals the goal's last applied opId or, for the first edit of a chain, if `baseVersion` equals the current version. Otherwise it opens a conflict `(id, rev)` holding the current state and the incoming edit; while the conflict is open, further edits become alternatives and increment `rev`. A resolution names the `(id, rev)` it examined and is rejected as stale if `rev` changed. The server stores the first outcome of every opId and resolution identifier and returns it on retries (the *memo*). Each request also carries the device's *watermark*, the order number of its first unanswered operation; by default the server ignores it (Section 4.1).

![Figure 1](figs/fig_sync_core.pdf)

*Figure 1. The synchronization core as implemented in `core/` and the reference server. P1–P3 are the crash points of scenario S5P. Components of the original architecture that were not implemented or evaluated are omitted.*

**Policies compared.** LWW-D and LWW-C are last-writer-wins per document and per field; VER-C and VER-M are the versioned protocol with the field and the goal as unit, and VER-M is the proposal. **MV-M** is a state-based multi-value register per goal: a write creates a sibling `(versionVector, value)` that dominates every sibling it has seen, and the join keeps the union minus dominated siblings. A goal with two or more siblings is in review, and the reviewer's choice is a dominating write. The join is idempotent, commutative and associative (checked on 2,000 random triples), so retries need no memo.

## 3. Methodology

**Preregistration.** Hypotheses H5–H8, metrics, tests and refutation criteria were registered in `PREREG.md` before the new experiments, and {{PREREG_DEVS}} dated deviations are listed there. The registration and most experiments date from the same day; their order is attested only by the repository's version history. Additions after first results are reported next to the preregistered measurements and marked as such; no refutation criterion was changed.

**Statistics.** We report the Hodges–Lehmann shift with the interval derived from the Mann–Whitney *U* distribution [Hollander et al. 2014], Holm's correction within each family, paired differences with bootstrap intervals where trials share seeds, and exact one-sided 95% Clopper–Pearson upper bounds for zero counts. Records and kills are clustered within trials, so per-record and per-kill bounds are nominal; we also give per-trial bounds.

**Artifact.** Code, specifications, TLC logs, raw results, analysis scripts and the preregistration are available at [anonymized artifact link]. The earlier artifact is kept unchanged on a frozen branch. One TypeScript synchronization core (`core/`) is shared by the Node.js testbed and the Android app.

## 4. Model checking the PEI protocol

**Model.** `SyncPEI.tla` models one goal: the apply rule involves only that goal's version, last opId and conflict. A device creates edits; the server processes the head of a device's queue, and the response may be lost, leaving the operation at the head to be retried with the same identifier; a device refreshes its replica; and the reviewer reads the open conflict and sends a resolution, whose response may also be lost. Field values are abstracted away. The constant `Memo` switches the memo on or off, and `Check` selects the apply rule: both checks (the server's rule), chaining only (the first edit of a chain is applied unconditionally) or base version only.

**Invariants.** `NoDoubleApply`: no opId is applied twice. `NoLostEdit`: every acknowledged opId was applied or preserved; it tracks identities, not values, and does not imply eventual delivery. `NoFalseConflict`: no edit is both applied and preserved, which is what a retry of an applied edit produces when it opens a conflict against the device's own write. `NoSelfConflict`: an edit chained to the goal's last applied operation never opens a conflict. `StaleResolutionRejected` and `NoDoubleResolution` cover resolutions.

*Table 1. TLC results (breadth-first, exhaustive within the bounds). The bounds on lost responses and on reviewer reads equal the edits per device.*

| Model | Devices × edits | Memo | Apply rule | Result | Distinct states |
|---|---|---|---|---|---|
| m1 | 2 × 2 | on | both | {{TLC_M1_OK}} | {{TLC_M1_STATES}} |
| m2 | 2 × 2 | off | both | `{{TLC_M2_INV}}` violated ({{TLC_M2_DEPTH}}-state trace) | — |
| m3 | 2 × 2 | off, without `NoFalseConflict` | both | {{TLC_M3_OK}} | {{TLC_M3_STATES}} |
| m4 | 2 × 3 | on | both | {{TLC_M4_OK}} | {{TLC_M4_STATES}} |
| m5 | 3 × 2 | on | both | {{TLC_M5_OK}} | {{TLC_M5_STATES}} |
| m6 | 2 × 2 | off, as m3 | chaining only | `{{TLC_M6_INV}}` violated ({{TLC_M6_DEPTH}}-state trace) | — |
| m7 | 2 × 2 | off, as m3 | base version only | `{{TLC_M7_INV}}` violated ({{TLC_M7_DEPTH}}-state trace) | — |
| m8 | 2 × 2 | off, as m7 without `NoSelfConflict` | base version only | {{TLC_M8_OK}} | {{TLC_M8_STATES}} |

**Who prevents what.** In m2 the first edit of a chain is applied and its response lost; the retry carries the same base version, which no longer matches the goal's version, so the server opens a conflict against the device's own write. This is the path behind the false conflicts of the earlier ablation. With the memo off (m3) every other invariant holds, including `NoDoubleApply`, but not because of chaining. The ablations separate the two checks. With chaining only (m6), the retried first edit is applied again in {{TLC_M6_DEPTH}} states. With the base version only, no edit is applied twice (m8), but a device's second offline edit conflicts with its own first one (m7). **The base-version check prevents double application, and chained edits inherit that protection from the first edit of the chain; chaining lets a device apply several offline edits in sequence; the memo makes a retry receive its original answer.** Without the memo the failure is a spurious review, not a corrupted plan.

### 4.1 Batches, delayed duplicates and a bounded memo

`SyncPEIx.tla` separates sending, processing and responding; lets a request carry the device's whole queue, as in the batched runs of Section 5.2; lets the network deliver a delayed copy of an old request; and adds two rules for discarding memo entries using the watermark. Under *collection on acknowledgement* the server deletes memo entries below the watermark; under the *watermark fence* it also discards, without evaluating them, operations below it. In the model the delayed copy holds only the last operation of a batch; the server test of Section 4.3 covers a delayed copy of a whole batch.

*Table 2. Extended model. Unless noted, two devices with two edits each, at most two lost messages and one delayed duplicate; x7 and x8 allow one lost message; x7 was stopped after 40 minutes.*

| Model | Request | Memo collection | Checked | Result | Distinct states |
|---|---|---|---|---|---|
| x1 | one operation | none | safety | {{TLCX_X1_OK}} | {{TLCX_X1_STATES}} |
| x2 | whole batch | none | safety | {{TLCX_X2_OK}} | {{TLCX_X2_STATES}} |
| x3 | whole batch | on acknowledgement | safety | `{{TLCX_X3_INV}}` violated ({{TLCX_X3_DEPTH}}-state trace) | — |
| x4 | whole batch | watermark fence | safety, bounded memo | {{TLCX_X4_OK}} | {{TLCX_X4_STATES}} |
| x5 | whole batch, memo off | — | safety | `{{TLCX_X5_INV}}` violated ({{TLCX_X5_DEPTH}}-state trace) | — |
| x6 | whole batch | watermark fence | liveness | {{TLCX_X6_OK}} | {{TLCX_X6_STATES}} |
| x7 | whole batch, 3 devices | watermark fence | safety | {{TLCX_X7_OK}} | {{TLCX_X7_STATES}} |
| x8 | whole batch, 3 edits/device | watermark fence | safety | {{TLCX_X8_OK}} | {{TLCX_X8_STATES}} |
| x9 | as x6, one reviewer read | watermark fence | liveness | `{{TLCX_X9_INV}}` violated | — |

Batching preserves every invariant (x2), and so does a delayed duplicate while the memo is kept (x1, x2). The memo cannot be pruned on acknowledgement alone (x3): an edit is applied and acknowledged, the device reports it, the server deletes the entry, and a delayed copy of the old request is evaluated again as a conflict against the device's own write. With the fence (x4) every invariant holds and the set of *active* memo entries keeps only operations above each watermark (`MemoBounded`). This is the rule of RIFL, which discards completion records below the lowest unacknowledged sequence number of each client and rejects older retries [Lee et al. 2015], and the client-server counterpart of the retention problem Andreakis [2026] shows for outbox recovery. Its safety assumes a contiguous, per-device numbering of operations, answers received in order, and a watermark that only grows and is updated in the same transaction as the outcomes. The bound is on active entries, not on storage: the reference server marks collected entries instead of deleting them, and a device that never returns keeps its entries active (RIFL bounds this with client leases).

### 4.2 Liveness

Under weak fairness for sending, processing, responding and reviewing, with bounded losses, x6 verifies that every queue drains, every edit is acknowledged and every conflict is closed. The control x9 shows what the last property depends on: with a single reviewer read, a stale rejection leaves the conflict open forever, so the reviewer must be able to re-read a conflict, which the earlier paper did not state.

### 4.3 Validating the implementation against the model

Following Cirstea et al. [2024], the reference server logs every decision in order, and `SyncPEITrace.tla` replays the server logic of `SyncPEI`: TLC accepts a trace only if each event is exactly the step the specification allows. All {{TRACE_EVENTS_OK}} events of {{TRACE_TRIALS_OK}} S7 executions over two goals (single operations and batches, 0% and 30% of responses lost) were {{TV_OK}}. A trace with one result changed was {{TV_MUTACAO}}, and traces of the server without memo were {{TV_SEMMEMO_CONTRA_MEMO}} by the specification with memo and {{TV_SEMMEMO_CONTRA_SEMMEMO}} by the one without it, where they violate `NoFalseConflict`. With the fence enabled, {{GC_TRIALS}} further executions ({{GC_EVENTS}} events) were {{TV_GC_OK}} with `NoFalseConflict` and `MemoBounded` checked at every step; the active memo never exceeded {{GC_GC_MEMO_MAX}} entries with single operations and {{GC_GCLOTE_MEMO_MAX}} with batches, against up to {{GC_GC_OPS_MAX}} operations per execution.

No delayed duplicate reached the server in those runs, so we replayed the x3 scenario against the reference server: an edit, its retry, the next edit reporting the new watermark, and a delayed copy of the first request, for a single operation and for a whole batch. Without collection the copy receives the memoized answer; with the fence it is discarded; with collection but no fence (a mutant) it opens a conflict against the device's own write ({{FENCE_OK}}). The core's PEI client now sends the watermark, derived from its persistent queue, and passes 20 lossy trials with collection enabled.

**Limits.** All checks are finite, and x7 is incomplete. Trace validation covers the server, with device and network behavior as observed inputs from the testbed. Server crashes are covered by the restart test of the earlier paper, not by the model.

## 5. Testbed experiments

### 5.1 Reanalysis of the earlier evaluation

We reran the analysis of the published raw data with the estimator, interval and correction of Section 3. Of {{E0_N}} comparisons between the non-idempotent queue (V2) and the proposal (V3) on cost metrics, {{E0_SIG_RAW}} had *p* < 0.05 uncorrected and {{E0_SIG_HOLM}} remain after Holm's correction, both on server processing time per record: in {{E0_S0_SCEN}}, the proposal costs {{E0_S0_HL}} ms more per record (95% CI {{E0_S0_CI}}; median of V2 {{E0_S0_MED}} ms), and in {{E0_S1_SCEN}}, {{E0_S1_HL}} ms more ({{E0_S1_CI}}). The cost of deduplication is detectable and negligible. The zero losses and duplicates of V3 over {{E0_ZERO_RECORDS}} records in {{E0_ZERO_RUNS}} runs give one-sided 95% upper bounds of {{E0_ZERO_UB_RUN}}% per run and, nominally, {{E0_ZERO_UB_REC}}% per record; the absence of duplicates follows from the UNIQUE constraint and verifies the implementation rather than an emergent property.

**Correction.** The earlier paper states that, without the memo, fewer than two thirds of new edits were applied after propagation. The metric counted the response *seen by the client*, overwritten on each retry: most of the remaining edits had been applied at the first attempt and the retry opened a false conflict, the m2 trace above. The client received an *applied* confirmation for fewer than two thirds of the new edits.

### 5.2 The protocol against a multi-value register CRDT

**Workloads.** S6 is the simulation of the earlier paper ({{S6_TRIALS}} trials per clock-skew setting; two professionals edit two goals of three fields offline and synchronize), with MV-M added on the same random stream. S7 runs the HTTP services with 200 trials per configuration, the same seeds for every policy, 5% of requests lost, 0–30 ms delay, and 0% or 30% of responses lost.

*Table 3. S6, no clock skew ({{S6_TRIALS}} trials). Incoherent goals: among goals in which two professionals each edited a field the other did not, those left unreviewed with values of both applied. Skews of ±600 s give the same picture.*

| Policy | Single-author field lost | Concurrent discarded silently | Concurrent preserved | Incoherent goals | Trials with review | Bytes per edit (1 round) |
|---|---|---|---|---|---|---|
| LWW-D | {{S6_LWWD_SINGLE}}% | {{S6_LWWD_DISCARD}}% | {{S6_LWWD_PRES}}% | {{S6_LWWD_INCOH}}% | {{S6_LWWD_REVIEW}}% | {{S6_LWWD_BYTES}} |
| LWW-C | {{S6_LWWC_SINGLE}}% | {{S6_LWWC_DISCARD}}% | {{S6_LWWC_PRES}}% | {{S6_LWWC_INCOH}}% | {{S6_LWWC_REVIEW}}% | {{S6_LWWC_BYTES}} |
| VER-C | {{S6_VERC_SINGLE}}% | {{S6_VERC_DISCARD}}% | {{S6_VERC_PRES}}% | {{S6_VERC_INCOH}}% | {{S6_VERC_REVIEW}}% | {{S6_VERC_BYTES}} |
| VER-M | {{S6_VERM_SINGLE}}% | {{S6_VERM_DISCARD}}% | {{S6_VERM_PRES}}% | {{S6_VERM_INCOH}}% | {{S6_VERM_REVIEW}}% | {{S6_VERM_BYTES}} |
| MV-M | {{S6_MVM_SINGLE}}% | {{S6_MVM_DISCARD}}% | {{S6_MVM_PRES}}% | {{S6_MVM_INCOH}}% | {{S6_MVM_REVIEW}}% | {{S6_MVM_BYTES}} |

**Preservation and review.** In S6, MV-M and VER-M preserve every concurrent edit, keep every goal coherent and open reviews in an {{S6_MV_EQ_VERM}} set of trials. In S7, MV-M lost {{S7_MV_0_LOST}} and {{S7_MV_30_LOST}} final edits, converged in {{S7_MV_30_CONV}} trials and opened no false conflict ({{S7_MV_30_FALSE}}) *without any memo*, whereas VER-M without memo had false conflicts in {{S7_VN_30_FALSE}} trials at 30% response loss.

*Table 4. S7, 30% of responses lost (200 trials per row). Lost edits count final edits for MV-M and operations for VER-M; retransmitted messages carry one operation, a batch or a goal state, depending on the row.*

| Policy | Memo | Ops per request | Lost edits | False-conflict trials | Retransmitted messages | Review attempts per trial | Stale resolutions |
|---|---|---|---|---|---|---|---|
| MV-M | not needed | goal state | {{S7_MV_30_LOST}} | {{S7_MV_30_FALSE}} | {{S7_MV_30_RETX}} | {{S7_MV_30_ATT}} | {{S7_MV_30_STALE}} |
| VER-M | on | 1 (earlier paper) | {{S7_VS_30_LOST}} | {{S7_VS_30_FALSE}} | {{S7_VS_30_RETX}} | {{S7_VS_30_ATT}} | {{S7_VS_30_STALE}} |
| VER-M | on | whole batch | {{S7_VB_30_LOST}} | {{S7_VB_30_FALSE}} | {{S7_VB_30_RETX}} | {{S7_VB_30_ATT}} | {{S7_VB_30_STALE}} |
| VER-M | off | 1 (earlier paper) | {{S7_VN_30_LOST}} | {{S7_VN_30_FALSE}} | {{S7_VN_30_RETX}} | {{S7_VN_30_ATT}} | {{S7_VN_30_STALE}} |

**Review rounds and message granularity.** With one operation per request, as in the earlier paper, VER-M needed {{S7_VS_30_ATT}} review attempts per trial against {{S7_MV_30_ATT}} for MV-M, and {{S7_VS_30_STALE}} of its resolutions were stale. By the preregistered criterion this does not refute H5.4 (Hodges–Lehmann shift {{H54_30_SINGLE_HL}}, 95% CI {{H54_30_SINGLE_CI}}), but paired by seed, MV-M needed fewer attempts in {{PAIR_30_SINGLE_LESS}} of 200 trials and more in {{PAIR_30_SINGLE_MORE}} (mean difference {{PAIR_30_SINGLE_MEAN}}, bootstrap 95% CI {{PAIR_30_SINGLE_CI}}). The comparison was unfair: MV-M ships the whole goal state in one message, so the reviewer never reads a conflict about to receive an alternative already in flight. When VER-M also sends the whole batch, the attempts coincide in {{PAIR_30_BATCH_EQ}} paired trials (also {{PAIR_0_BATCH_EQ}} without response loss) and no resolution is stale ({{S7_VB_30_STALE}}): the stale resolutions came from the message format, not from the reconciliation policy.

**Where the two differ.** The equivalence holds for these workloads, in which no professional edits a goal after seeing its alternatives. A targeted test shows the difference: if A changes a goal's objective and B its strategy concurrently, and a third professional sees both siblings and edits the criterion, the register's write dominates both siblings and starts from one of them, so A's objective is lost without a human decision; VER-M keeps the new edit as one more alternative and the conflict stays open. In both, a resolution that misses an alternative arriving after the reviewer's read leaves that alternative open.

**Metadata.** In one round MV-M carries fewer bytes per edit ({{S6_MVM_BYTES}}) than VER-M ({{S6_VERM_BYTES}}), refuting our expectation. Over 30 rounds (*p* = {{META_P}}, {{META_TRIALS}} trials) MV-M reaches {{META_K2_R30_MV}}, {{META_K3_R30_MV}} and {{META_K4_R30_MV}} bytes per edit for two, three and four professionals, while VER-M stays at {{META_K2_R30_VER}}. Neither matters for bandwidth.

**When to use which.** The register is the simpler choice when every professional reviews before editing a goal in conflict: no memo, no fence, and retries are safe by construction. The protocol is preferable when ordinary edits may reach a goal under review, since it keeps them as alternatives instead of resolving implicitly, or when client metadata must not grow with the team. An auditable history is not an argument for either, since both servers can log what they receive. We no longer claim a dependability advantage.

### 5.3 Sensitivity of goal-level review cost

**Model.** Each of *k* professionals touches each of *G* goals with probability *q* = √*p*, so that a pair touches the same goal with probability *p*; a professional who touches a goal edits one or two of its fields at random. VER-M and MV-M open a review on a goal touched by two or more professionals, so the probability that a round needs review is exactly 1 − *a*^*G*, with *a* = (1 − *q*)^*k* + *kq*(1 − *q*)^(*k*−1); VER-C opens one only if two professionals touched the same field. For *G* = 2 we also simulated {{E6_TRIALS}} trials per point; of {{E6_POINTS}} checks, {{E6_MISS}} exact value fell outside the simulated 95% interval, in line with chance, and MV-M and VER-M gave {{E6_MV_EQ_VERM}} counts at every point.

*Table 5. Rounds with at least one review (%), G = 2 goals, simulated ({{E6_TRIALS}} trials per cell).*

| *p* | VER-C, k=2 | VER-M, k=2 | VER-C, k=3 | VER-M, k=3 | VER-C, k=4 | VER-M, k=4 |
|---|---|---|---|---|---|---|
| 0.01 | {{E6_VERC_P1_K2}} | {{E6_VERM_P1_K2}} | {{E6_VERC_P1_K3}} | {{E6_VERM_P1_K3}} | {{E6_VERC_P1_K4}} | {{E6_VERM_P1_K4}} |
| 0.05 | {{E6_VERC_P5_K2}} | {{E6_VERM_P5_K2}} | {{E6_VERC_P5_K3}} | {{E6_VERM_P5_K3}} | {{E6_VERC_P5_K4}} | {{E6_VERM_P5_K4}} |
| 0.10 | {{E6_VERC_P10_K2}} | {{E6_VERM_P10_K2}} | {{E6_VERC_P10_K3}} | {{E6_VERM_P10_K3}} | {{E6_VERC_P10_K4}} | {{E6_VERM_P10_K4}} |
| 0.20 | {{E6_VERC_P20_K2}} | {{E6_VERM_P20_K2}} | {{E6_VERC_P20_K3}} | {{E6_VERM_P20_K3}} | {{E6_VERC_P20_K4}} | {{E6_VERM_P20_K4}} |
| 0.50 | {{E6_VERC_P50_K2}} | {{E6_VERM_P50_K2}} | {{E6_VERC_P50_K3}} | {{E6_VERM_P50_K3}} | {{E6_VERC_P50_K4}} | {{E6_VERM_P50_K4}} |

*Table 6. Exact share of rounds needing review (%) by number of goals, p = 0.05. "Given edits": among rounds in which someone edited.*

| Goals | VER-M, k=2 | VER-M, k=2, given edits | VER-C, k=2 | VER-M, k=3 | VER-M, k=4 |
|---|---|---|---|---|---|
| 2 | {{E6G_G2_K2_P5_VERM}} | {{E6G_G2_K2_P5_COND}} | {{E6G_G2_K2_P5_VERC}} | {{E6G_G2_K3_P5_VERM}} | {{E6G_G2_K4_P5_VERM}} |
| 5 | {{E6G_G5_K2_P5_VERM}} | {{E6G_G5_K2_P5_COND}} | {{E6G_G5_K2_P5_VERC}} | {{E6G_G5_K3_P5_VERM}} | {{E6G_G5_K4_P5_VERM}} |
| 10 | {{E6G_G10_K2_P5_VERM}} | {{E6G_G10_K2_P5_COND}} | {{E6G_G10_K2_P5_VERC}} | {{E6G_G10_K3_P5_VERM}} | {{E6G_G10_K4_P5_VERM}} |

Goal-level review costs more than field-level review at every point, as preregistered; the gap grows with *p* for two professionals and stops growing for {{E6_GAP_NONMONO_KS}} as both policies saturate. Our preregistered threshold for practical defensibility was a review rate below 10% at *p* ≤ 0.05 with two professionals and two goals. It is met by a narrow margin ({{E6_VERM_P5_K2}}%, 95% CI {{E6_VERM_P5_K2_CI}}), but only because rounds without any edit count in the denominator: among rounds with edits the rate is {{E6G_G2_K2_P5_COND}}%. It fails with three professionals and with more goals: with ten goals, *p* must stay below {{E6G_PMAX_G10}} to keep two professionals under 10%. Goal-level reconciliation is therefore defensible only for small teams with few goals whose members rarely edit the same goal between synchronizations. Because the co-editing probability of school teams is unknown, Tables 5 and 6 bound the cost rather than estimate it. The closest evidence comes from another domain: in about 14,000 Etherpad documents, simultaneous edits to common parts were very rare, but collaborators often worked on common parts at different times [D'Angelo et al. 2018], which is exactly what opens a review here.

## 6. The shared core under the testbed, and the app on an Android emulator

**The shared core under the testbed (E2b).** The Android app and the testbed share one TypeScript core (`core/`), so the integrity results of the earlier paper, obtained with a separate reference client, no longer carry over by assumption. Run as the testbed client in every earlier scenario (S1–S5P, same seeds, ten repetitions: {{E2B_TRIALS}} trials, {{E2B_RECORDS}} records, {{E2B_KILLS}} forced crashes), the core lost {{E2B_LOST}} records and duplicated {{E2B_DUP}} (upper bounds {{E2B_UB_TRIAL}}% per trial, nominally {{E2B_UB_REC}}% per record). The same client against a server without deduplication duplicated records in {{E2B_CTRL_P2}} trials when killed between acknowledgement and deletion (P2), so the crash points sit where the protocol is vulnerable. Against the reference client on the same machine, {{E2B_COST_SIG}} of {{E2B_COST_N}} cost comparisons differed after Holm's correction, {{E2B_SIG_ALL_LAT}} in local write latency ({{E2B_LAT_HL_MIN}}–{{E2B_LAT_HL_MAX}} ms more per write). The core's tests also exposed a defect absent from the reference client: with two concurrent drainers, one could spin without yielding while the other held every pending record in flight.

**The app's record path on an emulator.** No Android device was available, so the app ran on an emulator (Android 14, x86_64 image). The evaluation app exercises the outbox path for activity records only; it does not run the PEI client, so PEI reconciliation on Android is not tested. The emulator runs the same APK, the platform's SQLite and the Android process lifecycle, and `am force-stop` kills the process as on a device; it is a stand-in for process kills and network faults, not for latency, power loss, battery management or vendor-specific process killing. Across {{EMU_TRIALS}} trials of S2, S3, S4 and a drain-kill scenario S5D ({{EMU_RECORDS}} records), the app lost {{EMU_LOST}} records, duplicated {{EMU_DUP}} and left {{EMU_PEND}} pending (upper bounds {{EMU_UB_TRIAL}}% per trial, nominally {{EMU_UB_REC}}% per record).

In S5D the app records 1,000 activities offline, the network returns, and the harness kills the process as soon as the server receives a new record, relaunches it and repeats, three times per trial. Of {{EMU_S5D_PLANNED}} planned trials, {{EMU_S5D_TRIALS}} produced a result: in {{EMU_S5D_KILLED}} the harness made three kills on a live, draining process ({{EMU_KILLS_DRAIN}} kills; upper bounds {{EMU_UB_KTRIAL}}% per trial and, assuming independent kills, {{EMU_UB_KILL}}% per kill), and in {{EMU_S5D_NOKILL}} it detected no new record within its 20 s window and made none. The missing trial left no result line and its cause is unknown. The absence of a trigger is not evidence that draining did not happen: the detector read its baseline after reconnecting, so a fast drain could finish first (fixed in the artifact). Kills fell early in the drain, with {{EMU_KILL_FRAC_MIN}}–{{EMU_KILL_FRAC_MAX}}% of the records already delivered (median {{EMU_KILL_FRAC_MED}}%). The proxy dropped {{EMU_RESP_DROPS}} responses and {{EMU_REQ_DROPS}} requests and refused {{EMU_REQ_DOWN}} requests during outages in the instrumented trials, and the server received {{EMU_REDELIV}} arrivals beyond the distinct records ({{EMU_REDELIV_S4}} in S4, {{EMU_REDELIV_S5D}} in S5D), each of which the unique key absorbed. These counts show pressure on deduplication, not a counterfactual: the control without deduplication ran in the testbed only.

Running on the platform exposed two integration defects that neither the testbed nor the model could reach: the app read a table before creating it, and a command arriving while the previous one was finishing was silently dropped. Our first kill schedule also missed its target, landing during local writes rather than draining; those {{EMU_KILLS_WRITE}} kills ({{EMU_S5K_RECORDS}} records, no committed record lost, upper bound {{EMU_UB_WKILL}}% per kill) are reported apart.

## 7. Related work

**Preserve, coordinate or converge.** Concurrent edits of interdependent data admit three answers. The first preserves alternatives for a later decision: version vectors detect concurrency since LOCUS [Parker et al. 1983], Bayou added dependency checks and merge procedures [Terry et al. 1995], CouchDB exposes losing revisions to the application [Apache CouchDB 2025], Schiefer et al. [2022] keep conflicting edits in separate histories for users to reconcile, and Semenov and Aksenov [2026] detect conflicts from semantic dependencies between operations. Our goal-level unit is a coarse, fixed instance of that idea; the protocol adds resolutions guarded against late alternatives, and this paper adds their cost in reviews. The second coordinates: LoRe [Haas et al. 2023] and ConLoc [Köhler et al. 2025] coordinate only operations that may violate invariants, which makes those unavailable offline. The third converges with CRDTs [Shapiro et al. 2011a], among them the multi-value register [Shapiro et al. 2011b; Stewen and Kleppmann 2024], JSON documents [Kleppmann and Beresford 2017] and local-first applications [Kleppmann et al. 2019].

**Mobile and low-connectivity synchronization.** Simba offers tunable consistency for mobile apps [Perkins et al. 2015] after showing that popular apps lose or corrupt data under failures [Go et al. 2015]; Open Data Kit collects forms offline [Hartung et al. 2010]; Kolibri's Morango detects conflicts from record histories and leaves resolution to the application [Learning Equality 2020]. In this workshop, Matias and Macêdo [2026] buffer IoT data at the edge with store-and-forward, and Custódio and Rodrigues [2026] compare fault-tolerance strategies for MQTT middleware by loss and duplication. None addresses interdependent fields or review cost.

**Idempotence and retention.** Idempotence makes retries safe [Helland 2012]; an HTTP idempotency-key header is being standardized [Jena et al. 2026], and the outbox keeps accepted events from being left unsent [Richardson 2018]. RIFL turns at-least-once RPCs into exactly-once ones with durable completion records collected below each client's acknowledged prefix [Lee et al. 2015]; Andreakis [2026] shows that outbox recovery needs acceptance evidence at the destination and that finite retention reopens duplication. We verify the same collection rule with offline batches and human review.

**Formal methods and implementations.** TLA+ found defects that testing missed in production systems [Newcombe et al. 2015]; trace validation checks executions against specifications [Cirstea et al. 2024] and runs in continuous integration for a consensus system [Howard et al. 2024]. In this workshop, Peixoto and Mendizabal [2025] provide TLA+ primitives for lossy, duplicating links and Pazin and Dotti [2025] a Heard-Of framework; our model encodes losses and duplicates directly and could be rebuilt on the former.

## 8. Threats to validity

**Construct.** Several zero-failure results hold by construction, and we report them as verifications of the implementation. `NoLostEdit` tracks operation identities, not field values. The review-cost model assumes independent professionals and uniform choice of goals and fields; correlated editing (before a team meeting, for instance) would raise co-editing. The CRDT equivalence holds for workloads without ordinary edits over open conflicts.

**Internal.** Model checks are finite and do not prove refinement of the code; trace validation relates model and server only within the behaviors the testbed produced, and the fence met delayed duplicates only in the model and in a scripted server test. On the emulator, kills covered the early part of the drain only; later crash points are covered by the testbed. MV-M is our implementation; a production library could differ in metadata size but not in preservation and review, which follow from the register's definition.

**External.** S6 and S7 use synthetic workloads with two professionals; three and four appear only in the analytical model. No physical device, school network or power cut was tested, and the emulator says nothing about PEI reconciliation on Android.

## 9. Conclusion

**Each mechanism has a narrower role than we claimed.** The base-version check prevents double application; chaining lets a device apply several offline edits without conflicting with itself; the memo gives a retry its original answer, and without it a lost acknowledgement becomes a spurious review. The memo can be pruned only behind a per-device watermark fence, as in RIFL; collection on acknowledgement alone reopens false conflicts through delayed copies, which the model derives and a mutant of the reference server reproduces. Liveness requires that a reviewer can re-read a conflict.

**The protocol is not more reliable than a CRDT.** A per-goal multi-value register matches it on safety and review once both send the same granularity of message. The choice rests on semantics and engineering: the protocol keeps ordinary edits over an open conflict as alternatives, while the register resolves them implicitly; the protocol's client metadata does not grow with the team.

**Goal-level coherence is affordable only for small teams with few goals and rare co-editing.** The review rate grows quickly with team size and number of goals, and the co-editing probability of real teams, which decides the design, remains unmeasured.

**Two lessons apply beyond this protocol.** Comparisons between reconciliation schemes should fix message granularity before attributing differences to the policy. And zero failures are evidence only when the faults are shown to have hit the protocol where it is vulnerable: reporting injected faults, absorbed redeliveries and the state at each crash, as we did, also exposed a kill schedule of our own that missed its target, and each layer of evaluation (model, core tests, platform) caught defects the others could not.

**Future work.** The preregistered field experiments remain: the same scenarios on physical entry-level devices (H6.1, H6.2), school network traces replayed against the protocol (H6.3), power cuts during local writes (H6.4), the PEI client on Android, and a measurement of how often professionals edit the same goal between synchronizations.

## Declaration on the use of generative AI

As required by the SBC Code of Conduct for Authors (item 2.III), we declare the use of generative AI. Claude (Anthropic, Opus-class models, 2026) was used under the authors' direction to write and debug code (TLA+ models and ablations, trace validation, testbed extensions, the Android evaluation app and its harness, analysis scripts), to propose experimental and analysis procedures, which the authors approved and recorded in the preregistration, to redraw Figure 1, and to draft and revise the English text. Pre-submission critiques of a previous version were produced with ChatGPT (OpenAI) and Claude, and the authors decided which changes to adopt. Undermind was used to search the literature. Every number in the text is produced by scripts from the result files in the artifact, and the references were checked against their DOI or URL; the authors reviewed code, results and text, take full responsibility for the content, and list no AI tool as author.

<!-- ## Acknowledgements: funding, UNEMAT, schools (after authorization) -->

## References

<!-- References checked on 21–22/12/2026 (see referencias.md). Pending: pages/DOI of the ERI-GO 2026 paper. -->

Andreakis, A. (2026). Machine-checked dual-write recovery from a commit log. arXiv preprint. DOI 10.48550/arXiv.2608.00501

Apache CouchDB (2025). Replication and conflict model. Documentation, version 3.5.1. https://docs.couchdb.org/en/3.5.1/replication/conflicts.html

CGI.br – Comitê Gestor da Internet no Brasil (2026). TIC Educação 2025: principais resultados. NIC.br, São Paulo.

Cirstea, H. et al. (2024). Validating traces of distributed programs against TLA+ specifications. In SEFM 2024, pp. 126–143. arXiv:2404.16075

Cooper, J. O., Heron, T. E. and Heward, W. L. (2020). Applied Behavior Analysis. 3rd ed. Pearson.

Custódio, T. L. and Rodrigues, L. A. (2026). Avaliação de estratégias de tolerância a falhas em middlewares MQTT para IoT. In Anais do XXVII Workshop de Testes e Tolerância a Falhas (WTF 2026), pp. 53–66. DOI 10.5753/wtf.2026.22908

D'Angelo, G., Di Iorio, A. and Zacchiroli, S. (2018). Spacetime characterization of real-time collaborative editing. Proceedings of the ACM on Human-Computer Interaction, 2(CSCW). DOI 10.1145/3274310

Go, Y., Agrawal, N., Aranya, A. and Ungureanu, C. (2015). Reliable, consistent, and efficient data sync for mobile apps. In USENIX FAST 15. https://www.usenix.org/conference/fast15/technical-sessions/presentation/go

Haas, J. et al. (2023). LoRe: a programming model for verifiably safe local-first software. ACM Transactions on Programming Languages and Systems. DOI 10.1145/3633769

Hartung, C., Lerer, A., Anokwa, Y., Tseng, C., Brunette, W. and Borriello, G. (2010). Open Data Kit: tools to build information services for developing regions. In ICTD 2010. DOI 10.1145/2369220.2369236

Helland, P. (2012). Idempotence is not a medical condition. Communications of the ACM, 55(5). DOI 10.1145/2160718.2160734

Hollander, M., Wolfe, D. A. and Chicken, E. (2014). Nonparametric Statistical Methods. 3rd ed. Wiley, Hoboken.

Howard, H. et al. (2024). Smart casual verification of the Confidential Consortium Framework. In USENIX NSDI 24, pp. 259–276. arXiv:2406.17455

Jena, J., Dalal, S. and Tishkin, D. (2026). The Idempotency-Key HTTP Header Field. Internet-Draft draft-ietf-httpapi-idempotency-key-header-09 (work in progress), IETF. https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/

Kleppmann, M. and Beresford, A. R. (2017). A conflict-free replicated JSON datatype. IEEE TPDS, 28(10):2733–2746. DOI 10.1109/TPDS.2017.2697382

Kleppmann, M., Wiggins, A., van Hardenberg, P. and McGranaghan, M. (2019). Local-first software. In Onward! 2019. DOI 10.1145/3359591.3359737

Köhler, M. et al. (2025). Consistent local-first software: enforcing safety and invariants for local-first applications. IEEE Transactions on Software Engineering, pp. 53–65. DOI 10.1109/TSE.2024.3477723

Learning Equality (2020). Morango developer documentation. https://morango.readthedocs.io/

Lee, C., Park, S. J., Kejriwal, A., Matsushita, S. and Ousterhout, J. (2015). Implementing linearizability at large scale and low latency. In SOSP 2015, pp. 71–86. DOI 10.1145/2815400.2815416

Matias, J. A. and Macêdo, R. J. A. (2026). Resilient IIoT communication via edge-based store-and-forward and SLO monitoring. In Anais do XXVII Workshop de Testes e Tolerância a Falhas (WTF 2026), pp. 242–246 (work in progress). DOI 10.5753/wtf.2026.24074

Newcombe, C., Rath, T., Zhang, F., Munteanu, B., Brooker, M. and Deardeuff, M. (2015). How Amazon Web Services uses formal methods. CACM, 58(4):66–73. DOI 10.1145/2699417

Parker, D. S. et al. (1983). Detection of mutual inconsistency in distributed systems. IEEE TSE, SE-9(3):240–247. DOI 10.1109/TSE.1983.236733

Pazin, Y. S. and Dotti, F. L. (2025). Um arcabouço em TLA+ para especificação e verificação de algoritmos distribuídos usando o modelo Heard-Of. In Anais do XXVI Workshop de Testes e Tolerância a Falhas (WTF 2025), pp. 126–139. DOI 10.5753/wtf.2025.9510

Peixoto, D. C. F. and Mendizabal, O. M. (2025). Reusable TLA+ communication primitives for modeling and verifying distributed systems. In Anais do XXVI Workshop de Testes e Tolerância a Falhas (WTF 2025), pp. 113–125. DOI 10.5753/wtf.2025.8866

Perkins, D., Agrawal, N., Aranya, A., Yu, C., Go, Y., Madhyastha, H. V. and Ungureanu, C. (2015). Simba: tunable end-to-end data consistency for mobile apps. In EuroSys 2015. DOI 10.1145/2741948.2741974

Richardson, C. (2018). Microservices Patterns. Manning.

Schiefer, N., Litt, G. and Jackson, D. (2022). Merge what you can, fork what you can't: managing data integrity in local-first software. In PaPoC '22. DOI 10.1145/3517209.3524041

Semenov, G. and Aksenov, V. (2026). Semantic conflict model for collaborative data structures. In PaPoC '26. DOI 10.1145/3806077.3806700

Shapiro, M., Preguiça, N., Baquero, C. and Zawirski, M. (2011a). Conflict-free replicated data types. In SSS 2011, LNCS 6976, pp. 386–400. DOI 10.1007/978-3-642-24550-3_29

Shapiro, M., Preguiça, N., Baquero, C. and Zawirski, M. (2011b). A comprehensive study of convergent and commutative replicated data types. Research Report RR-7506, INRIA.

Stewen, L. and Kleppmann, M. (2024). Undo and redo support for replicated registers. In PaPoC '24. DOI 10.1145/3642976.3653029

Terry, D. B. et al. (1995). Managing update conflicts in Bayou, a weakly connected replicated storage system. In SOSP '95. DOI 10.1145/224056.224070

Thereza, W. B., Bastos, P. A. C. and Coelho, U. M. (2026). Registros pedagógicos sob conectividade intermitente: avaliação de um protótipo do núcleo de sincronização de uma arquitetura offline-first para aplicativos educacionais voltados ao TEA. In Anais da ERI-GO 2026. <!-- pages / DOI after proceedings -->
