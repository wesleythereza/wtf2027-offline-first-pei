<!--
DRAFT for WTF 2027 (SBRC workshop). SBC template, English.
Every number below is a {{KEY}} filled by render.py from values.json (built by build_values.py from the result files).
Do not type numbers by hand. Sections marked [PENDING-FIELD] depend on E2–E4 (Pedro, schools, CEP) and must be
filled or cut before submission. Target length: 12 pages + references (check the 2027 call).
Relationship to the ERI-GO 2026 paper: this is an extension. It must cite it, say so in the introduction and in the
submission form, and not reuse its tables. Check the call's rule on previously published regional papers.
-->

# Retries, Chains and Reviews: Model Checking and Measuring an Offline-First Reconciliation Protocol for Individualized Education Plans

Wesley Barbosa Thereza¹, Pedro Antônio Carvalho Bastos¹, Ubirajara Martin Coelho¹ <!-- confirm author list -->

¹Universidade do Estado de Mato Grosso (UNEMAT) – Alto Araguaia, MT – Brazil

**Abstract.** Educational apps for autistic children must keep activity records and the individualized education plan (PEI) consistent across devices in schools with intermittent connectivity. In earlier work we proposed a per-data-type synchronization protocol (an idempotent outbox for immutable records; goal-level versions, operation chaining, explicit conflicts and guarded reviewer resolutions for the PEI) and evaluated it in a fault-injection testbed. This paper subjects that protocol to three tests it had not faced. First, we model the PEI protocol in TLA+ and check it exhaustively for up to three devices or three edits per device: the server-side operation memo is what prevents *false conflicts* after lost acknowledgements, whereas chaining alone already prevents double application. Second, we compare it with a multi-value register CRDT under paired workloads: both preserve every concurrent edit and open the same reviews; an apparent advantage of the CRDT in review rounds disappears once message granularity is equalized. Third, we derive the human review cost of goal-level reconciliation: with two professionals and a per-pair co-editing probability of {{META_P}}, {{E6_VERM_P5_K2}}% of synchronization rounds require review, rising to {{E6_VERM_P5_K3}}% with three. We also correct the statistical analysis of the earlier evaluation and one misstatement in it.

## 1. Introduction

Structured teaching of autistic children relies on recording every trial, and those records drive the review of the individualized education plan (PEI), a document written jointly by teachers and therapists [Cooper et al. 2020]. Brazilian schools, rural ones in particular, often lack reliable Internet access for pedagogical use [CGI.br 2026]. An app that loses a record, duplicates it, or silently drops one professional's edit to the plan distorts the data the team uses to decide what to teach next.

In earlier work [Thereza et al. 2026] we proposed a synchronization core that treats the two kinds of data differently. Activity records are immutable facts and go through a transactional outbox with idempotent insertion. The PEI is reconciled per *goal* (objective, strategy and success criterion), because its three fields depend on each other: each edit carries an operation identifier (opId), the base version and the device's previous opId, so that consecutive offline edits by one device chain without conflict; any other concurrent edit opens an explicit conflict that preserves all alternatives; a reviewer's resolution is rejected if alternatives arrived after it was read; and the server memoizes the outcome of each opId and resolution identifier so that retries receive the original answer. A seeded fault-injection testbed showed no lost or duplicated records in {{ERIGO_RUNS_V3}} runs and no lost PEI edits in {{ERIGO_PEI_TRIALS}} HTTP trials.

That evaluation left three questions open, and each of them matters for a dependability claim:

1. **Which mechanism prevents which failure?** The testbed showed that disabling the opId memo produced false conflicts under lost acknowledgements, but a statistical ablation cannot say whether the memo is *necessary* for safety, or only for answering retries correctly, nor whether other interleavings break the protocol.
2. **Is a bespoke protocol needed at all?** A multi-value register CRDT [Shapiro et al. 2011b] also preserves concurrent values for later human decision and needs no server memo. The earlier paper argued for server-mediated optimistic control on engineering grounds, without measuring the alternative.
3. **What does goal-level reconciliation cost?** Reviewing whole goals instead of fields avoids incoherent plans but sends more synchronizations to a human. The earlier paper reported this cost for a single workload.

This paper answers them with a formal model, a paired comparison against a CRDT baseline, and a review-cost curve. Its contributions are:

- a TLA+ specification of the PEI reconciliation protocol and an exhaustive check, for up to three devices or three edits per device, of six safety invariants; the check reproduces the false-conflict failure without the memo in a four-state trace and shows that chaining alone already prevents double application (Section 4);
- a paired comparison between the protocol and a per-goal multi-value register under the workloads of the earlier evaluation, which shows equivalence in preservation and review, isolates message granularity as the source of a difference in review rounds, and measures metadata growth over 30 rounds (Section 5.2);
- an exact and simulated curve of the fraction of synchronization rounds that require human review as a function of co-editing probability and team size, which delimits the regime in which goal-level reconciliation is defensible (Section 5.3);
- a corrected reanalysis of the earlier testbed results, with an estimator and interval consistent with the test and a multiple-comparison correction, and the separation of properties that hold by construction from empirical findings (Section 5.1);
- [PENDING-FIELD] an evaluation of the same core on Android devices, under connectivity traces measured in schools and under power cuts (Section 6).

All hypotheses and analyses were preregistered before the new experiments were run; deviations are listed with dates in the artifact.

## 2. System model and protocol

We summarize the protocol of [Thereza et al. 2026] only as far as the new results need it.

**System model.** A small team (a teacher and one to three therapists) shares one child's PEI. Each professional uses one device. Devices are crash-recovery with durable local storage (SQLite in WAL mode with `synchronous=FULL`); the server is crash-recovery with a durable database. The network may drop requests, drop responses, delay messages and be unavailable for long periods; it does not corrupt or forge messages. Clocks are not trusted for ordering. All devices synchronize through one server.

**Records.** Each record receives a UUID and a per-device sequence number and is written to the local database and to the outbox in the same transaction. The server inserts by UUID under a UNIQUE constraint and orders by (device, sequence).

**PEI.** The unit of reconciliation is the goal. An edit carries `(opId, baseVersion, prevOpId)`. The server applies it if `prevOpId` equals the last applied opId of that goal, or, when there is no `prevOpId`, if `baseVersion` equals the current version. Otherwise it opens a conflict `(id, rev)` holding the current state and the incoming edit; while the conflict is open, further edits become alternatives and increment `rev`. A resolution names the `(id, rev)` it examined and is rejected as stale if `rev` changed. The server stores the first outcome of every opId and resolution identifier and returns it on retries (the *memo*).

![Figure 1](figs/fig_sync_core.pdf)

*Figure 1. The synchronization core as implemented in `core/` and the reference server. P1–P3 are the crash points of scenario S5P. Components of the original architecture that were not implemented or evaluated (connectivity monitor, telemetry, object storage, authentication) are omitted.*

**Policies compared.** Following the earlier paper, LWW-D is last-writer-wins per document; LWW-C is last-writer-wins per field; VER-C and VER-M are the versioned protocol with the field and the goal as unit, respectively. VER-M is the proposal. This paper adds **MV-M**, a state-based multi-value register per goal: each goal holds a set of siblings `(versionVector, value)`; a local write creates a sibling whose version vector dominates all siblings it has seen; the join is the union minus strictly dominated siblings. A goal with more than one sibling is in review; the reviewer's choice is an ordinary write that dominates all siblings. The join is idempotent, commutative and associative (checked on 2,000 random triples), so retries need no memo.

## 3. Methodology

**Preregistration.** Before running any new experiment we registered hypotheses H5–H8, the metrics, the statistical tests and the refutation criteria in `PREREG.md`. Eight deviations are dated in that file. Two of them added measurements after the first results were seen, and both are reported next to the preregistered ones: a batched VER-M run, because the preregistered comparison of review rounds was confounded by message granularity (Section 5.2), and a 30-round metadata measurement, because one round favors the CRDT. No hypothesis or refutation criterion was changed.

**Statistics.** For continuous metrics we report the Hodges–Lehmann estimate of the shift between two groups with the interval derived from the Mann–Whitney *U* distribution, exact for small samples without ties and asymptotic otherwise [Hollander et al. 2014], and Holm's correction across the family of comparisons. For counts of zero events we report one-sided Clopper–Pearson 95% upper bounds. The earlier paper paired a Mann–Whitney test with a bootstrap interval of the difference of medians; the two answer different questions and disagreed in two comparisons (Section 5.1).

**Artifact.** The earlier artifact is kept unchanged on a frozen branch. The new code shares one TypeScript synchronization core (`core/`) between the Node.js testbed and the Android app, so the device experiments exercise the same code that the testbed measures. <!-- add public URL / DOI at camera-ready -->

## 4. Model checking the PEI protocol

**Model.** `SyncPEI.tla` models one goal (the protocol treats goals independently). Its actions are: a device creates an edit (`Edit`); the server processes the head of a device's queue, with the response delivered or lost (`Process`); a device refreshes its replica (`Pull`); the reviewer reads the open conflict (`ReadConflict`); and the reviewer sends a resolution, with the response delivered or lost (`SendResolution`). A lost response leaves the operation at the head of the queue, so the next `Process` is a retry with the same identifier. Field values are abstracted away (only operation identities are tracked) and lost requests are omitted, since they are equivalent to not acting. The constant `Memo` switches the server memo on or off.

**Invariants.** `NoDoubleApply`: no opId is applied twice. `NoLostEdit`: every acknowledged edit was either applied or preserved as an alternative. `NoFalseConflict`: no edit is both applied and preserved as an alternative, which is what happens when a retry of an applied edit opens a conflict against the device's own write. `StaleResolutionRejected`: no resolution is applied without having seen every alternative. `NoDoubleResolution`: no resolution identifier is applied twice. `TypeOK` completes the set. `NoLostEdit` and `StaleResolutionRejected` hold almost by construction of the model (an edit is acknowledged only after evaluation; `rev` grows with each alternative) and serve as sanity checks; the informative invariants are `NoDoubleApply` and `NoFalseConflict`.

**Results.** Table 1 lists the configurations, all checked exhaustively by TLC (breadth-first).

*Table 1. TLC results. In every model, the bounds on lost responses and on reviewer reads equal the bound on edits per device.*

| Model | Devices | Edits/device | Memo | Result | Distinct states |
|---|---|---|---|---|---|
| m1 | 2 | 2 | on | {{TLC_M1_OK}} | {{TLC_M1_STATES}} |
| m2 | 2 | 2 | off | `{{TLC_M2_INV}}` violated ({{TLC_M2_DEPTH}}-state trace) | — |
| m3 | 2 | 2 | off, without `NoFalseConflict` | {{TLC_M3_OK}} | {{TLC_M3_STATES}} |
| m4 | 2 | 3 | on | {{TLC_M4_OK}} | {{TLC_M4_STATES}} |
| m5 | 3 | 2 | on | {{TLC_M5_OK}} | {{TLC_M5_STATES}} |

The counterexample of m2 is short: a device creates an edit; the server applies it and the response is lost; the device retries the same edit. The chain no longer matches, because the goal's last opId is now that very edit, and the server opens a conflict against the device's own write. This is the path behind the false conflicts measured in the earlier ablation, now obtained from the specification rather than from statistics.

m3 is the result we did not anticipate in the earlier paper. With the memo off and `NoFalseConflict` removed, every other invariant holds, including `NoDoubleApply`: chaining already rejects the retry. **The memo is therefore not a safety mechanism against duplication; it is what makes a retry receive the correct answer.** Without it, the failure is a spurious review that a human must close, not a corrupted plan. The earlier paper did not separate these two roles of the memo.

**Limits.** The check covers the bounds of Table 1, not arbitrary numbers of devices, edits or losses. The correspondence between the model and the server code was established by hand. Batches with more than one operation per request, which Section 5.2 shows to matter for review rounds, are outside the model.

## 5. Testbed experiments

### 5.1 Reanalysis of the earlier evaluation

We reran the analysis of the published raw data (unchanged on the frozen branch) with the estimator, interval and correction of Section 3. Of {{E0_N}} comparisons between the non-idempotent queue (V2) and the proposal (V3) on cost metrics, {{E0_SIG_RAW}} had *p* < 0.05 uncorrected and {{E0_SIG_HOLM}} remain after Holm's correction, both on server processing time per record (the earlier paper reported the three uncorrected ones): in {{E0_S0_SCEN}}, the proposal costs {{E0_S0_HL}} ms more per record (95% CI {{E0_S0_CI}}; median of V2 {{E0_S0_MED}} ms), and in {{E0_S1_SCEN}}, {{E0_S1_HL}} ms more ({{E0_S1_CI}}). The cost of deduplication is detectable and negligible in absolute terms; no client-side metric differs.

The zero losses and duplicates of V3 over {{E0_ZERO_RECORDS}} records in {{E0_ZERO_RUNS}} runs give one-sided 95% upper bounds of {{E0_ZERO_UB_REC}}% per record and {{E0_ZERO_UB_RUN}}% per run. These bounds are the correct way to report a zero, but we stress that the absence of duplicates follows from the UNIQUE constraint and the ordering result from a sequence the client already generates in order: they verify the implementation, not an emergent property. The same applies to the preservation and coherence columns of the PEI simulation (Table 2).

**Correction.** The earlier paper states that, without the memo, fewer than two thirds of new edits were applied after propagation. The metric counted the response *seen by the client*, which is overwritten on each retry, not application at the server. Instrumenting the run shows that most of the remaining edits had been applied at the first attempt and the retry opened a false conflict, which is the m2 trace above. The correct statement is that the client received an *applied* confirmation for fewer than two thirds of the new edits.

### 5.2 The protocol against a multi-value register CRDT

**Workloads.** S6 is the simulation of the earlier paper: {{S6_TRIALS}} trials per clock-skew setting, two professionals editing two goals of three fields offline and synchronizing; we added MV-M on the same random stream, so the five policies see the same edits. S7 runs the HTTP services with 200 trials per configuration, 5% of requests lost, 0–30 ms delay, and 0% or 30% of responses lost.

*Table 2. S6, no clock skew ({{S6_TRIALS}} trials). Skews of ±600 s give the same picture.*

| Policy | Single-author field lost | Concurrent edits silently discarded | Concurrent edits preserved | Incoherent goals | Trials with review | Metadata bytes/edit (1 round) |
|---|---|---|---|---|---|---|
| LWW-D | {{S6_LWWD_SINGLE}}% | {{S6_LWWD_DISCARD}}% | {{S6_LWWD_PRES}}% | {{S6_LWWD_INCOH}}% | {{S6_LWWD_REVIEW}}% | {{S6_LWWD_BYTES}} |
| LWW-C | {{S6_LWWC_SINGLE}}% | {{S6_LWWC_DISCARD}}% | {{S6_LWWC_PRES}}% | {{S6_LWWC_INCOH}}% | {{S6_LWWC_REVIEW}}% | {{S6_LWWC_BYTES}} |
| VER-C | {{S6_VERC_SINGLE}}% | {{S6_VERC_DISCARD}}% | {{S6_VERC_PRES}}% | {{S6_VERC_INCOH}}% | {{S6_VERC_REVIEW}}% | {{S6_VERC_BYTES}} |
| VER-M | {{S6_VERM_SINGLE}}% | {{S6_VERM_DISCARD}}% | {{S6_VERM_PRES}}% | {{S6_VERM_INCOH}}% | {{S6_VERM_REVIEW}}% | {{S6_VERM_BYTES}} |
| MV-M | {{S6_MVM_SINGLE}}% | {{S6_MVM_DISCARD}}% | {{S6_MVM_PRES}}% | {{S6_MVM_INCOH}}% | {{S6_MVM_REVIEW}}% | {{S6_MVM_BYTES}} |

**Preservation and review.** In S6, MV-M and VER-M preserve every concurrent edit, keep every goal coherent and open reviews in an {{S6_MV_EQ_VERM}} set of trials. In S7, MV-M lost {{S7_MV_0_LOST}} and {{S7_MV_30_LOST}} final edits (0% and 30% of responses lost), converged in {{S7_MV_30_CONV}} trials and opened no false conflict ({{S7_MV_30_FALSE}}) *without any memo*, whereas VER-M without the memo had false conflicts in {{S7_VN_30_FALSE}} trials at 30% response loss. This is the expected consequence of an idempotent join, and it confirms that, for safety, the CRDT is at least as good as the proposal.

*Table 3. S7, 30% of responses lost (200 trials per row). Lost edits count final edits for MV-M and operations for VER-M.*

| Policy | Memo | Operations per request | Lost edits | Trials with false conflict | Edit retransmissions | Review attempts per trial | Resolutions that did not close the goal |
|---|---|---|---|---|---|---|---|
| MV-M | not needed | goal state | {{S7_MV_30_LOST}} | {{S7_MV_30_FALSE}} | {{S7_MV_30_RETX}} | {{S7_MV_30_ATT}} | {{S7_MV_30_STALE}} |
| VER-M | on | 1 (earlier paper) | {{S7_VS_30_LOST}} | {{S7_VS_30_FALSE}} | {{S7_VS_30_RETX}} | {{S7_VS_30_ATT}} | {{S7_VS_30_STALE}} |
| VER-M | on | whole batch | {{S7_VB_30_LOST}} | {{S7_VB_30_FALSE}} | {{S7_VB_30_RETX}} | {{S7_VB_30_ATT}} | {{S7_VB_30_STALE}} |
| VER-M | off | 1 (earlier paper) | {{S7_VN_30_LOST}} | {{S7_VN_30_FALSE}} | {{S7_VN_30_RETX}} | {{S7_VN_30_ATT}} | {{S7_VN_30_STALE}} |

**Review rounds and message granularity.** The first comparison favored MV-M: with one operation per request, as in the earlier paper, VER-M needed {{S7_VS_30_ATT}} review attempts per trial against {{S7_MV_30_ATT}} for MV-M (Hodges–Lehmann shift MV-M − VER-M {{H54_30_SINGLE_HL}} attempts, *p* {{H54_30_SINGLE_P}}), and {{S7_VS_30_STALE}} of its resolutions were rejected as stale. The comparison was unfair: MV-M ships the whole goal state in one message, so the reviewer never reads a conflict that is about to receive an alternative already in flight. When VER-M also sends the whole batch per request, the two policies are indistinguishable (identical means, {{S7_VB_30_ATT}}; HL {{H54_30_BATCH_HL}}, *p* {{H54_30_BATCH_P}}) and no resolution is stale ({{S7_VB_30_STALE}}). The stale resolutions of the earlier evaluation were a property of the message format, not of the reconciliation policy. The batched run is a recorded deviation from the preregistered comparison.

**Metadata.** In one round, MV-M carries fewer bytes per edit ({{S6_MVM_BYTES}}) than VER-M ({{S6_VERM_BYTES}}), which refutes our preregistered expectation. Over 30 rounds with co-editing probability {{META_P}} ({{META_TRIALS}} trials), version vectors accumulate entries: MV-M reaches {{META_K2_R30_MV}}, {{META_K3_R30_MV}} and {{META_K4_R30_MV}} bytes per edit for two, three and four professionals, while VER-M grows only from {{META_K2_R1_VER}} to {{META_K2_R30_VER}} and does not depend on team size ({{META_K4_R30_VER}} with four). Both are tens of bytes; neither matters for bandwidth.

**What remains of the proposal.** Under these workloads the CRDT matches the proposal on every safety and review metric. The remaining arguments for the proposal are engineering ones: an auditable server-side history of operations and resolutions, a client that does not maintain version vectors, and metadata per edit that does not grow with the team. Whether these justify a bespoke protocol is a design judgment that the numbers above inform but do not settle; we no longer claim a dependability advantage.

### 5.3 The cost of goal-level review

**Model.** Each of *k* professionals touches each of the two goals with probability *q* = √*p*, so that a pair touches the same goal with probability *p*; a professional who touches a goal edits one or two of its fields at random. VER-M and MV-M open a review on a goal touched by two or more professionals; VER-C only if two professionals touched the same field. We computed the probability of at least one review exactly, by enumeration, and simulated {{E6_TRIALS}} trials per point. Of {{E6_POINTS}} checks (15 grid points for each version policy), {{E6_MISS}} exact value fell outside the simulated 95% interval, in line with chance. MV-M and VER-M gave {{E6_MV_EQ_VERM}} counts at every point, as expected.

*Table 4. Trials with at least one review (%), simulated, {{E6_TRIALS}} trials per cell.*

| *p* | VER-C, k=2 | VER-M, k=2 | VER-C, k=3 | VER-M, k=3 | VER-C, k=4 | VER-M, k=4 |
|---|---|---|---|---|---|---|
| 0.01 | {{E6_VERC_P1_K2}} | {{E6_VERM_P1_K2}} | {{E6_VERC_P1_K3}} | {{E6_VERM_P1_K3}} | {{E6_VERC_P1_K4}} | {{E6_VERM_P1_K4}} |
| 0.05 | {{E6_VERC_P5_K2}} | {{E6_VERM_P5_K2}} | {{E6_VERC_P5_K3}} | {{E6_VERM_P5_K3}} | {{E6_VERC_P5_K4}} | {{E6_VERM_P5_K4}} |
| 0.10 | {{E6_VERC_P10_K2}} | {{E6_VERM_P10_K2}} | {{E6_VERC_P10_K3}} | {{E6_VERM_P10_K3}} | {{E6_VERC_P10_K4}} | {{E6_VERM_P10_K4}} |
| 0.20 | {{E6_VERC_P20_K2}} | {{E6_VERM_P20_K2}} | {{E6_VERC_P20_K3}} | {{E6_VERM_P20_K3}} | {{E6_VERC_P20_K4}} | {{E6_VERM_P20_K4}} |
| 0.50 | {{E6_VERC_P50_K2}} | {{E6_VERM_P50_K2}} | {{E6_VERC_P50_K3}} | {{E6_VERM_P50_K3}} | {{E6_VERC_P50_K4}} | {{E6_VERM_P50_K4}} |

Goal-level review costs more than field-level review at every point, as preregistered, but the gap does not grow monotonically with *p*: it widens up to *p* ≈ 0.1–0.2 and then narrows as both policies saturate. Our preregistered threshold for practical defensibility was a review rate below 10% at *p* ≤ 0.05 with two professionals. It is met by a narrow margin ({{E6_VERM_P5_K2}}%, 95% CI {{E6_VERM_P5_K2_CI}}) and fails with three professionals ({{E6_VERM_P5_K3}}%). Goal-level reconciliation is therefore defensible only for small teams whose members rarely edit the same goal between synchronizations. The real co-editing rate in schools is unknown and is the parameter that decides the question; measuring it is part of the field study.

## 6. The shared core under the full testbed, and on devices

**The shared core under the testbed (E2b).** The Android app and the testbed now share one TypeScript core (`core/`), so the integrity results of the earlier paper, obtained with a separate reference client, no longer carry over by assumption. We ran the core as the testbed client under every scenario of the earlier evaluation (S1–S5P, the same seeds, ten repetitions): {{E2B_TRIALS}} trials, {{E2B_RECORDS}} records, {{E2B_KILLS}} forced crashes. It lost {{E2B_LOST}} records and duplicated {{E2B_DUP}} (one-sided 95% upper bound {{E2B_UB_REC}}% per record). As a sensitivity control, the same client against a server without deduplication duplicated records in {{E2B_CTRL_P2}} trials when killed after receiving an acknowledgement and before deleting it (P2), which shows that the crash points sit where the protocol is vulnerable. Against the reference client run on the same machine, {{E2B_COST_SIG}} of {{E2B_COST_N}} cost comparisons differed after Holm's correction, {{E2B_SIG_ALL_LAT}} of them in local write latency: the core takes {{E2B_LAT_HL_MIN}}–{{E2B_LAT_HL_MAX}} ms longer per write. Its write transaction reads the sequence number from the database, which the reference client keeps in memory; whatever the cause, the difference is three orders of magnitude below the 100 ms threshold of H6.2. Requests, draining time and server processing did not differ. Writing the core's tests also exposed a defect absent from the reference client: with two concurrent drainers, a drainer that found every pending record in flight in the other spun without yielding, starving the event loop. A regression test now fails without the fix.

### 6.1 Devices, real networks and power cuts [PENDING-FIELD]

<!-- Fill from field/runs/*/raw.jsonl after the device runs, the school traces and the power bench. Keep the
preregistered criteria; report failures as failures. If E4 is not run, say so and drop H6.4. -->

**Android (H6.1, H6.2).** The core of Section 2 runs inside an Expo/React Native app with the device's SQLite. A PC-side harness drives it over `adb` deep links through the same fault-injection proxy and compares the app's ground-truth table, written in the same transaction as each record, with the server. Scenarios S2, S3, S4 and S5K (the app killed three times during draining, then resumed) run ten times on an entry-level and a mid-range device. *[results: lost/duplicated records with Clopper–Pearson bounds; p95 of local write latency per model against the 100 ms threshold]*

**School networks (H6.3).** A probe left in each school issues one HTTP request every 30 s for five school days and records only success and round-trip time. Traces are summarized (fraction of time offline, number and length of outages, RTT) and replayed with `tc netem`. *[results: trace summary per school; V3 integrity under replay; Spearman correlation between offline fraction and V1 losses, with V1 run in the testbed client behind the same interface]*

**Power cuts (H6.4).** A Linux board with an SD card writes one record per transaction and reports each committed sequence number over UDP; a relay cuts power at random instants; after reboot, `PRAGMA integrity_check` and the stored sequence are compared with the last number reported before the cut. *[results: N cuts, integrity, lost committed records; SD card brand/model]*

## 7. Related work

**Concurrency detection and preserved conflicts.** Version vectors detect concurrent updates to replicated copies since LOCUS [Parker et al. 1983]. Bayou added dependency checks and application-defined merge procedures [Terry et al. 1995]. CouchDB, and PouchDB and Couchbase Lite with it, keeps concurrent revisions of a document as leaves of a revision tree, picks a deterministic winner for reads and exposes the losers in `_conflicts`, leaving resolution to the application [Apache CouchDB 2025]. Behaviorally it is the closest design to ours: no concurrent revision is lost and resolution is explicit. The difference is the unit: CouchDB reconciles whole documents, whereas the protocol reconciles the goal, the smallest unit whose fields must be reviewed together, and guards the resolution against alternatives that arrive after it was read.

**CRDTs.** Conflict-free replicated data types converge without coordination [Shapiro et al. 2011a]. The multi-value register keeps every concurrently written value until a later write that has seen them supersedes all [Shapiro et al. 2011b]; Kleppmann and Beresford [2017] use it as a building block of a JSON datatype, and local-first software builds collaborative apps on such types [Kleppmann et al. 2019]. Herrera et al. [2026] apply CRDTs at the edge under intermittent connectivity. Section 5.2 uses a per-goal multi-value register as a baseline and finds it equivalent to the proposal on preservation and review.

**Mobile data synchronization.** Simba gives mobile apps a table abstraction with tunable consistency [Perkins et al. 2015], after showing that popular apps lose or corrupt data under concurrent use and failures [Go et al. 2015]. In low-connectivity settings, Open Data Kit collects forms offline and uploads them when a network is available [Hartung et al. 2010]. Kolibri, an offline-first educational platform, synchronizes institutional data peer to peer with Morango, which detects conflicts from record version histories and leaves the resolution strategy to the application [Learning Equality 2020]. Closer to the fault-tolerance community, Matias and Macêdo [2026] buffer industrial IoT data at the edge with store-and-forward to survive wide-area instability. None of these addresses records with interdependent fields or measures the cost of human review.

**Idempotence.** Retries are unavoidable when responses can be lost, and idempotence is what makes them safe [Helland 2012]. An HTTP idempotency-key header is being standardized at the IETF [Jena et al. 2026], and the transactional outbox ensures that no locally accepted event is left unsent [Richardson 2018]. Our contribution here is to delimit the role of the operation memo: chaining already prevents double application, and the memo prevents the retry from being answered with a conflict against the device's own write.

**Formal methods in systems.** TLA+ model checking found defects in production systems that testing had missed [Newcombe et al. 2015]. We use TLC in the same spirit at small scale: bounded models do not replace proof, but they derive from the specification the failure that the experiments had only shown statistically.

## 8. Threats to validity

**Construct.** Several zero-failure results hold by construction (UNIQUE insertion, ordering by client sequence, preservation and coherence by policy definition). We report them as verifications of the implementation and keep them apart from empirical results. The review-cost model assumes independent professionals, uniform choice of fields and two goals; real plans have more goals and correlated editing (for example, before a team meeting), which would raise co-editing.

**Internal.** The model-to-code correspondence of Section 4 is manual. MV-M was implemented by us for this comparison; a production CRDT library could differ in metadata size, but not in the preservation and review behavior, which follows from the register's definition.

**External.** S6 and S7 use synthetic workloads with two professionals; Section 5.3 extends to four only in the analytical model. Field results, when available, will cover two device models and a few schools in one Brazilian state.

**Conclusion.** Testbed results are seeded and repeatable; the statistics of Section 5.1 replace those of the earlier paper. All hypotheses, including the ones refuted (metadata in one round, monotonic growth of the review gap), were preregistered.

## 9. Conclusion

Three findings change how the protocol should be described. The operation memo is not what prevents duplicated edits; chaining is, and the memo makes retries receive the right answer. A multi-value register CRDT is as safe as the protocol and opens the same reviews once both use the same message granularity; the case for the protocol rests on auditability and client simplicity, not on dependability. And goal-level reconciliation keeps plans coherent at a human cost that is acceptable only for small teams with rare co-editing: about one synchronization round in ten requires review with two professionals at a {{META_P}} co-editing probability, and about one in four with three. The next step is the one that can decide the design: measuring how often professionals actually edit the same goal in schools, alongside the device and network experiments of Section 6.

## Acknowledgements

<!-- funding, UNEMAT, schools (after authorization) -->

## References

<!-- Only references with DOI/URL verified on 21/12/2026 (see referencias.md). Pending: pages/DOI of the ERI-GO 2026 paper (proceedings not yet on SOL). -->

Apache CouchDB (2025). Replication and conflict model. Documentation, version 3.5.1. https://docs.couchdb.org/en/3.5.1/replication/conflicts.html

CGI.br – Comitê Gestor da Internet no Brasil (2026). TIC Educação 2025: principais resultados. NIC.br, São Paulo.

Cooper, J. O., Heron, T. E. and Heward, W. L. (2020). Applied Behavior Analysis. 3rd ed. Pearson.

Go, Y., Agrawal, N., Aranya, A. and Ungureanu, C. (2015). Reliable, consistent, and efficient data sync for mobile apps. In USENIX FAST 15. https://www.usenix.org/conference/fast15/technical-sessions/presentation/go

Hartung, C., Lerer, A., Anokwa, Y., Tseng, C., Brunette, W. and Borriello, G. (2010). Open Data Kit: tools to build information services for developing regions. In ICTD 2010. DOI 10.1145/2369220.2369236

Helland, P. (2012). Idempotence is not a medical condition. ACM Queue, 10(4). https://queue.acm.org/detail.cfm?id=2187821

Herrera, N. I., Gómez-Torres, E. R., González, E. E., Toasa, R. M. and Baldeón, P. (2026). CAMS F Edge DTN: context-aware offline-first synchronization and local reasoning using CRDTs and MQTT-SN. Future Internet, 18(4):180. DOI 10.3390/fi18040180

Hollander, M., Wolfe, D. A. and Chicken, E. (2014). Nonparametric Statistical Methods. 3rd ed. Wiley, Hoboken.

Jena, J., Dalal, S. and Tishkin, D. (2026). The Idempotency-Key HTTP Header Field. Internet-Draft draft-ietf-httpapi-idempotency-key-header-09, IETF. https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/

Kleppmann, M. and Beresford, A. R. (2017). A conflict-free replicated JSON datatype. IEEE TPDS, 28(10):2733–2746. DOI 10.1109/TPDS.2017.2697382

Kleppmann, M., Wiggins, A., van Hardenberg, P. and McGranaghan, M. (2019). Local-first software. In Onward! 2019. DOI 10.1145/3359591.3359737

Learning Equality (2020). Morango developer documentation. https://morango.readthedocs.io/

Matias, J. A. and Macêdo, R. J. A. (2026). Resilient IIoT communication via edge-based store-and-forward and SLO monitoring. In Anais do XXVII Workshop de Testes e Tolerância a Falhas (WTF 2026), pp. 242–246. DOI 10.5753/wtf.2026.24074

Newcombe, C., Rath, T., Zhang, F., Munteanu, B., Brooker, M. and Deardeuff, M. (2015). How Amazon Web Services uses formal methods. CACM, 58(4):66–73. DOI 10.1145/2699417

Parker, D. S. et al. (1983). Detection of mutual inconsistency in distributed systems. IEEE TSE, SE-9(3):240–247. DOI 10.1109/TSE.1983.236733

Perkins, D., Agrawal, N., Aranya, A., Yu, C., Go, Y., Madhyastha, H. V. and Ungureanu, C. (2015). Simba: tunable end-to-end data consistency for mobile apps. In EuroSys 2015. DOI 10.1145/2741948.2741974

Richardson, C. (2018). Microservices Patterns. Manning.

Shapiro, M., Preguiça, N., Baquero, C. and Zawirski, M. (2011a). Conflict-free replicated data types. In SSS 2011, LNCS 6976, pp. 386–400. DOI 10.1007/978-3-642-24550-3_29

Shapiro, M., Preguiça, N., Baquero, C. and Zawirski, M. (2011b). A comprehensive study of convergent and commutative replicated data types. Research Report RR-7506, INRIA.

Terry, D. B. et al. (1995). Managing update conflicts in Bayou, a weakly connected replicated storage system. In SOSP '95. DOI 10.1145/224056.224070

Thereza, W. B., Bastos, P. A. C. and Coelho, U. M. (2026). Registros pedagógicos sob conectividade intermitente: avaliação de um protótipo do núcleo de sincronização de uma arquitetura offline-first para aplicativos educacionais voltados ao TEA. In Anais da ERI-GO 2026. <!-- pages / DOI after proceedings -->
