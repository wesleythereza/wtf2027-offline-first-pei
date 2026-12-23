---
title: "Retries, Versions and Reviews: Model Checking and Measuring an Offline-First Reconciliation Protocol for Individualized Education Plans"
---

::: {custom-style="Author"}
Wesley Barbosa Thereza¹, Pedro Antônio Carvalho Bastos¹, Ubirajara Martin Coelho¹
:::

::: {custom-style="Address"}
¹Universidade do Estado de Mato Grosso (UNEMAT) – Alto Araguaia, MT – Brazil
:::

::: {custom-style="Email"}
{wesley,pedro.bastos,ubirajara}@unemat.br
:::

::: {custom-style="Abstract"}
**Abstract.** Apps for autistic children must keep activity records and education plans consistent across intermittent connections. TLA+ model checking shows that the base-version check detects concurrent edits, chaining prevents self-conflicts, the memo prevents false conflicts from retries, and a watermark fence bounds the memo. At equal message granularity, a per-goal multi-value register matched the protocol until goals under review were edited, then superseded 475 of 1,520 values without recorded review (238 outside the edited field); a per-field register only edited-field values, the protocol none. With co-editing probability 0.05, a synthetic model needs review in 9.8% of rounds for two goals and 40.1% for ten. Emulated app kills lost no record.
:::



## 1. Introduction

Structured teaching of autistic children relies on recording every trial, and those records drive the review of the individualized education plan (PEI), a document written jointly by teachers and therapists [Cooper et al. 2020]. Brazilian schools, rural ones in particular, often lack reliable Internet access for pedagogical use [CGI.br 2026]. An app that loses a record, duplicates it, or silently drops one professional's edit to the plan distorts the data the team uses to decide what to teach next.

In earlier work [Thereza et al. 2026] we proposed a synchronization core with two paths (Section 2): a transactional outbox with idempotent insertion for immutable activity records, and, for the PEI, per-goal versions with operation chaining, explicit conflicts that keep every alternative, guarded reviewer resolutions and a server-side memo of operation outcomes. This paper reuses that protocol and its raw data; the model, the ablations, the CRDT comparison, the review-cost analysis and the Android runs are new, and one earlier conclusion is corrected (Section 5.1).

That evaluation left three questions open. Which mechanism prevents which failure? Is a bespoke protocol needed at all, given that a multi-value register CRDT [Shapiro et al. 2011b] also preserves concurrent values without a memo? And what does goal-level reconciliation cost in human reviews?

None of the mechanisms is new: outboxes, idempotency records, optimistic concurrency and multi-value registers are established, the watermark fence we verify is the one RIFL uses for exactly-once RPCs [Lee et al. 2015], and local-first work already argues that the unit of conflict should follow semantic dependencies [Schiefer et al. 2022, Semenov and Aksenov 2026]. The contributions are analytical:

- a TLA+ specification of the protocol, checked within finite bounds, with ablations that separate necessary from redundant mechanisms, batched requests, delayed duplicates, liveness, and validation against 2,005 server events of the implementation (Section 4);
- a paired comparison with per-goal and per-field multi-value registers, including the ordinary edit over an open conflict that separates them (Section 5.2);
- an exact model of the share of synchronization rounds that need human review, by co-editing probability, team size and number of goals (Section 5.3);
- a corrected reanalysis of the earlier results, runs of the shared core under the full testbed, and runs of the app's record path on an Android emulator under process kills and network faults (Sections 5.1 and 6).

Sections 5 and 6 test preregistered hypotheses; the model results are verification results. Field experiments on physical devices, school networks and power cuts were preregistered but not run (Section 9).

## 2. System model and protocol

**System model.** A small team (a teacher and one to three therapists) shares one child's PEI. Each professional uses one device. Devices and the one server they all synchronize through are crash-recovery with durable storage (SQLite in WAL mode with `synchronous=FULL` on devices). The network may drop requests and responses, delay messages and be unavailable for long periods, but does not corrupt or forge messages. Clocks are not trusted for ordering.

**Records.** Each record receives a UUID and a per-device sequence number and is written to the local database and to the outbox in the same transaction. The server inserts by UUID under a UNIQUE constraint and orders by (device, sequence).

**PEI.** The unit of reconciliation is the goal. An edit carries `(opId, baseVersion, prevOpId)`, where `prevOpId` is the device's previous edit to that goal since its last refresh. The server applies an edit if `prevOpId` equals the goal's last applied opId or, for the first edit of a chain, if `baseVersion` equals the current version. Otherwise it opens a conflict `(id, rev)` holding the current state and the incoming edit; while the conflict is open, further edits become alternatives and increment `rev`. A resolution names the `(id, rev)` it examined and is rejected as stale if `rev` changed. The server stores the first outcome of every opId and resolution identifier and returns it on retries (the *memo*). Each request also carries the device's *watermark*, the order number of its first unanswered operation; by default the server ignores it (Section 4.1).

**Policies compared.** LWW-D and LWW-C are last-writer-wins per document and per field; VER-C and VER-M are the versioned protocol with the field and the goal as unit, and VER-M is the proposal. **MV-M** is a state-based multi-value register per goal: a write creates a sibling `(versionVector, value)` that dominates every sibling it has seen, and the join keeps the union minus dominated siblings. A goal with two or more siblings is in review, and the reviewer's choice is a dominating write. The join is idempotent, commutative and associative (checked on 2,000 random triples), so retries need no memo. **MV-F**, a control added for Section 5.2, is the same register per field, with each write carrying the goal's causal context (the join of the version vectors of all the goal's siblings); a goal is in review if a field has two siblings or two fields have concurrent heads.

![Figure 1. The synchronization core as implemented in `core/` and the reference server. The gray band is the network (lost requests and responses, delay, outages); P1–P3 are the crash points of scenario S5P.](../figs/fig_sync_core.png){width=100%}

## 3. Methodology

**Preregistration.** Hypotheses H5–H8, metrics, tests and refutation criteria were registered in `PREREG.md` before the new experiments; 26 dated deviations are listed there. Registration and most experiments date from the same day, so their order is attested only by the version history. Later additions are marked as such; no refutation criterion was changed.

**Statistics.** We report the Hodges–Lehmann shift with the interval derived from the Mann–Whitney *U* distribution, by normal approximation for large samples [Hollander et al. 2014], Holm's correction within each family, paired differences with bootstrap intervals where trials share seeds, and exact one-sided 95% Clopper–Pearson upper bounds for zero counts. Records and kills are clustered within trials, so per-record and per-kill bounds are nominal; we also give per-trial bounds.

**Artifact.** Code, specifications, TLC logs, raw results, analysis scripts and the preregistration are available at [anonymized artifact link].

## 4. Model checking the PEI protocol

**Model.** `SyncPEI.tla` models one goal: the apply rule involves only that goal's version, last opId and conflict. A device creates edits; the server processes the head of a device's queue, and the response may be lost, leaving the operation at the head to be retried with the same identifier; a device refreshes its replica; and the reviewer reads the open conflict and sends a resolution, whose response may also be lost. Field values are abstracted away. The constant `Memo` switches the memo on or off, and `Check` selects the apply rule: both checks (the server's rule), chaining only (the first edit of a chain is applied unconditionally) or base version only.

**Invariants.** `NoDoubleApply`: no opId is applied twice. `NoLostEdit`: every acknowledged opId was applied or preserved (identities, not values). `NoFalseConflict`: no edit is both applied and preserved, which is what a retry of an applied edit produces when it opens a conflict against the device's own write. `NoSelfConflict`: an edit chained to the goal's last applied operation never opens a conflict. `StaleResolutionRejected` and `NoDoubleResolution` cover resolutions. `NoSilentOverwrite`: no edit is applied, without a conflict, over another author's write that it has not seen, that is, unless it continues the device's own chain or starts from the current version. It holds by construction under the server's rule and is informative in the ablations.

| Model | Devices × edits | Memo | Rule | Result | Distinct states |
|---|---|---|---|---|---|
| m1 | 2 × 2 | on | both | no violation | 21,850 |
| m2 | 2 × 2 | off | both | `NoFalseConflict` violated (4 states) | — |
| m3\* | 2 × 2 | off | both | no violation | 166,567 |
| m4 | 2 × 3 | on | both | no violation | 1,097,947 |
| m5 | 3 × 2 | on | both | no violation | 8,695,431 |
| m6 | 2 × 2 | off | chaining | `NoDoubleApply` violated (4 states) | — |
| m7 | 2 × 2 | off | base | `NoSelfConflict` violated (5 states) | — |
| m8\* | 2 × 2 | off | base | no violation | 192,376 |
| m9 | 2 × 2 | on | chaining | `NoSilentOverwrite` violated (5 states) | — |
| m10\* | 2 × 2 | on | chaining | no violation | 6,581 |

Table: Table 1. TLC results (breadth-first, exhaustive within the bounds). Lost responses and reviewer reads are bounded by the edits per device. Rule: both checks (the server's), chaining only, or base version only. \*: checked without the invariant violated in the row above.

**Who prevents what.** In m2 the first edit of a chain is applied and its response lost; the retry carries the same base version, which no longer matches the goal's version, so the server opens a conflict against the device's own write. Without the memo (m3) no edit is applied twice because the base-version check rejects the retry; with chaining only, the retried first edit is applied again (m6). With the memo, chaining alone also prevents double application, since the retry receives its memoized answer (m10): the memo and the base-version check are redundant defences against it. What only the base-version check provides is concurrency detection. Without it the first edit of each chain is applied unconditionally, and one device's offline edit overwrites the other's without a conflict (5 states, m9), a failure the earlier invariants miss because `NoLostEdit` counts the overwritten edit as applied. With the base version only, a device's second offline edit conflicts with its own first one (m7), which chaining prevents. Without the memo the failure is a spurious review, not a corrupted plan.

### 4.1 Batches, delayed duplicates and a bounded memo

`SyncPEIx.tla` separates sending, processing and responding; lets a request carry the device's whole queue, as in the batched runs of Section 5.2; lets the network deliver a delayed copy of an old request; and adds two rules for discarding memo entries using the watermark. Under *collection on acknowledgement* the server deletes memo entries below the watermark; under the *watermark fence* it also discards, without evaluating them, operations below it. In the model the delayed copy holds only the last operation of a batch; the server test of Section 4.3 covers a delayed copy of a whole batch.

| Model | Request | Collection | Checked | Result | Distinct states |
|---|---|---|---|---|---|
| x1 | 1 operation | none | safety | no violation | 1,250,249 |
| x2 | batch | none | safety | no violation | 1,813,195 |
| x3 | batch | ack | safety | `NoFalseConflict` violated (9 states) | — |
| x4 | batch | fence | safety, bound | no violation | 1,813,195 |
| x5 | batch, no memo | — | safety | `NoFalseConflict` violated (7 states) | — |
| x6 | batch | fence | liveness | no violation | 2,113,671 |
| x7 | batch, 3 devices | fence | safety | no violation; complete to depth 25, then stopped | 123,332,154 |
| x8 | batch, 3 edits | fence | safety | no violation | 68,290,557 |
| x9 | as x6, 1 review read | fence | liveness | `ConflictsClose` violated | — |

Table: Table 2. Extended model. Unless noted, two devices with two edits each, at most two lost messages and one delayed duplicate; x7 and x8 allow one lost message; x7 was stopped after 40 minutes. Collection: on acknowledgement (ack) or behind the watermark fence (fence).

Batching preserves every invariant of the extended model (x2), and so does a delayed duplicate while the memo is kept (x1, x2). The memo cannot be pruned on acknowledgement alone (x3): an edit is applied and acknowledged, the device reports it, the server deletes the entry, and a delayed copy of the old request is evaluated again as a conflict against the device's own write. With the fence (x4) every invariant holds and the *active* memo keeps only operations above each watermark (`MemoBounded`). This is RIFL's rule, which discards completion records below each client's lowest unacknowledged sequence number and rejects older retries [Lee et al. 2015]. It assumes that every operation of a device below its watermark has a durably recorded answer, that numbering is contiguous per device across all goals and never reused, and that the watermark only grows and is updated with the outcomes in one transaction; the model checks one goal, while the fenced runs of Section 4.3 and the core's tests use two. The bound is on active entries, not storage: the reference server marks collected entries, and a device that never returns keeps its entries active (RIFL uses client leases).

### 4.2 Liveness

Under weak fairness for sending, processing, responding and reviewing, with bounded losses, x6 verifies that every queue drains, every edit is acknowledged and every conflict is closed. The control x9 shows what the last property depends on: with a single reviewer read, a stale rejection leaves the conflict open forever, so the reviewer must be able to re-read a conflict, which the earlier paper did not state.

### 4.3 Validating the implementation against the model

Following Cirstea et al. [2024], the reference server logs every decision in order, and `SyncPEITrace.tla` replays the server logic of `SyncPEI`: TLC accepts a trace only if each event is exactly the step the specification allows. All 2,005 events of 200 S7 executions over two goals (single operations and batches, 0% and 30% of responses lost) were accepted. A trace with one result changed was rejected; traces of the server without memo were rejected by the specification with memo and accepted by the one without it, where they violate `NoFalseConflict`. With the fence enabled, 200 further executions (4,006 events) were accepted with `NoFalseConflict` and `MemoBounded` checked at every step; the active memo never exceeded 2 entries with single operations and 8 with batches, against up to 10 operations per execution.

No delayed duplicate reached the server in those runs, so we replayed x3 against it, for a single operation and for a batch. Without collection the copy receives the memoized answer; with the fence it is discarded; with collection but no fence (a mutant) it opens a conflict against the device's own write (all six checks pass). The core's PEI client now sends the watermark, derived from its persistent queue, and passes 20 lossy trials with collection enabled.

## 5. Testbed experiments

### 5.1 Reanalysis of the earlier evaluation

The scenarios of the earlier paper are S1 (steady recording online), S2 (offline burst of 10 to 1,000 records, network restored after 10 s), S3 (intermittent network), S4 (10% or 30% of responses lost), and S5R and S5P (client killed at random or at P1–P3). We reran the analysis of the published raw data with the methods of Section 3. Of 28 cost comparisons between the non-idempotent queue (V2) and the proposal (V3), 3 had *p* < 0.05 uncorrected and 2 survive Holm's correction, both on server processing time per record: 0.0020 ms more in S2 (95% CI [0.0013, 0.0026]; V2 median 0.012 ms) and 0.0017 ms in S4 with 10% of responses lost ([0.0009, 0.0026]), detectable but small in absolute terms. The zero losses and duplicates of V3 over 77,100 records in 130 runs give one-sided 95% upper bounds of 2.3% per run and, nominally, 0.0039% per record; the absence of duplicates follows from the UNIQUE constraint.

**Correction.** The earlier paper states that, without the memo, fewer than two thirds of new edits were applied after propagation. The metric counted the response *seen by the client*, overwritten on each retry: most remaining edits had been applied at the first attempt and the retry opened a false conflict (the m2 trace). Fewer than two thirds received an *applied* confirmation.

### 5.2 The protocol against a multi-value register CRDT

**Workloads.** S6 is the simulation of the earlier paper (10,000 trials per clock-skew setting; two professionals edit two goals of three fields offline and synchronize), with MV-M added on the same random stream. S7 runs the HTTP services with 200 trials per configuration, 5% of requests lost, 0–30 ms delay, and 0% or 30% of responses lost. For this paper every S7 row was rerun with the same offline edits in each trial: with the testbed's reference client at both loss rates, and with the shared core's PEI client at 30%. Seeds fix the offline edits, not message timing, so reruns differ slightly. The *final-state* criterion is common to all policies: a value (each device's last value for each field) is kept if, after the reviews, it is current or an open alternative, or the reviewer saw it in a resolution attempt, which measures exposure to review, not human awareness. *Receipt* is checked by last value for the registers and by operation identity, which also covers intermediate edits, for VER-M.

**Preservation and review.** In S6 (no clock skew; ±600 s gives the same picture), LWW-D lost 44.3% of single-author fields, both last-writer-wins policies discarded every concurrent edit silently, and VER-C left 92.6% of the goals in which two professionals edited different fields with values of both applied and unreviewed; MV-M and VER-M preserved every concurrent edit, kept every goal coherent and opened reviews in an identical set of trials (82.9%). In S7 no row lost a value by either criterion (Table 3; VER-M received all 1,403 operations). In VER-M without memo alone, 45 values were absent from the state and seen by the reviewer only in attempts answered as stale; that row resent 168 resolutions after they had been applied, which a resolution memo would have answered with their outcome. Both devices matched the server after a final pull in every trial; the registers had no false conflict *without any memo* (MV-F counted per goal: 0/200), and VER-M without memo had false conflicts in 145/200 trials. The core's PEI client matched the reference client in integrity, review attempts (1.73 against 1.81) and stale resolutions.

**Review rounds and message granularity.** With one operation per request, as in the earlier paper, VER-M needed 1.81 review attempts per trial (automated reviewer decisions, not human time) against 1.18 for MV-M, and 66/362 of its resolutions were stale. By the preregistered criterion this does not refute H5.4 (Hodges–Lehmann shift -1.00, 95% CI [-1.00, 0.00]), but paired by trial, MV-M needed fewer attempts in 101 of 200 trials and more in 0 (mean difference -0.64, bootstrap 95% CI [-0.74, -0.54]). The comparison was unfair: MV-M ships the whole goal state in one message, so the reviewer never reads a conflict about to receive an alternative already in flight. When VER-M also sends the whole batch, the attempts coincide in 200/200 paired trials and no resolution is stale (0/235): the stale resolutions came from the message format, not from the reconciliation policy.

**Where the two differ.** In these workloads no professional edits a goal after seeing its alternatives, so we added an exploratory third step: with the reviewer paused, a third professional loads the state and edits one field of each goal in conflict, a field that neither, one or both concurrent edits touched (100 trials per variant at 30% response loss, reusing workloads of which 89 open a conflict: a demonstration, not a rate). Our per-goal register's write supersedes every sibling it saw and starts from one of them: in every one of the 70, 75 and 59 trials with such an edit, values were superseded without a recorded review, 237 in the rewritten field and 238 in others, and no goal stayed under review. The editor's replica held those alternatives, so they are lost only if the interface does not show them. MV-F superseded the 237 rewritten values and 0 others, and the goal stayed under review after 159 of 251 edits: all 85 to an untouched field, where it matched VER-M, and 58 of 95 and 16 of 71 when one or both devices had edited it. VER-M kept every edit as an alternative, so every goal stayed under review and nothing was superseded, by construction. H5.1 (no silent discard by MV-M) thus holds in the registered workloads and fails here. The remaining gap, edits that rewrite a concurrently edited field, is a difference of review policy, not a limitation of CRDTs.

| Policy | Memo | Request | Lost | False conflicts | Retx. | Review attempts | Stale |
|---|---|---|---|---|---|---|---|
| MV-M | none | goal state | 0/860 | 0/200 | 401 | 1.18 | 0/235 |
| MV-F | none | field states | 0/860 | 0/200 | 403 | 1.18 | 0/235 |
| VER-M | on | 1 operation | 0/860 | 0/200 | 734 | 1.81 | 66/362 |
| VER-M | on | batch | 0/860 | 0/200 | 390 | 1.18 | 0/235 |
| VER-M | off | 1 operation | 0/860 | 145/200 | 693 | 2.67 | 159/535 |
| VER-M\* | on | 1 operation | 0/860 | 0/200 | 660 | 1.73 | 68/345 |
| VER-M\* | on | batch | 0/860 | 0/200 | 392 | 1.18 | 0/235 |

Table: Table 3. S7, 30% of responses lost (200 trials per row, same offline edits). Lost: values not kept in the final state (none was lost on receipt either). False conflicts: trials with a review opened by one device's writes alone (MV-F: per goal). \*: run with the app's PEI client (`core/`) instead of the testbed's. Retx.: retransmitted messages, each carrying one operation, a batch, a goal state or field states. Stale: resolutions rejected as stale (registers: that left the goal in conflict).

**Metadata.** In one round MV-M carries fewer metadata bytes per edit (not total traffic) than VER-M (9.0 against 14.3), refuting our expectation; after 30 rounds (*p* = 0.05) it carries 23.2–38.5 bytes for two to four professionals against 18.0.

**When to use which.** A multi-value register is the simpler choice when the interface shows a goal's alternatives before any edit to it, or blocks edits that rewrite a concurrently edited field: no memo, no fence, and retries are safe by construction. The per-field register with a goal-level flag needs only the second, narrower rule. The protocol is preferable when ordinary edits may rewrite a field under review, since it keeps them as alternatives, or when client metadata must not grow with the team. In the configurations tested, without such edits no policy lost anything.

### 5.3 Sensitivity of goal-level review cost

**Model.** Each of *k* professionals touches each of *G* goals with probability *q* = √*p*, so that a pair touches the same goal with probability *p*; a professional who touches a goal edits one or two of its fields at random. VER-M and MV-M open a review on a goal touched by two or more professionals, so the probability that a round needs review is exactly 1 − *a*^*G*^, with *a* = (1 − *q*)^*k*^ + *kq*(1 − *q*)^*k*−1^; VER-C opens one only if two professionals touched the same field. A simulation of 100,000 trials per point (*G* = 2) agreed with it (1 of 30 exact values outside the 95% interval), and MV-M and VER-M gave identical counts.

| *p* | VER-C, k=2 | VER-M, k=2 | VER-C, k=3 | VER-M, k=3 | VER-C, k=4 | VER-M, k=4 |
|---|---|---|---|---|---|---|
| 0.01 | 1.16 | 2.08 | 3.07 | 5.48 | 5.95 | 10.02 |
| 0.05 | 5.48 | 9.77 | 14.49 | 23.92 | 25.16 | 38.83 |
| 0.10 | 10.89 | 18.99 | 26.81 | 41.84 | 43.29 | 61.34 |
| 0.20 | 20.95 | 35.85 | 46.09 | 66.34 | 67.49 | 84.41 |
| 0.50 | 47.85 | 75.13 | 81.80 | 95.69 | 95.14 | 99.36 |

Table: Table 4. Rounds with at least one review (%), G = 2 goals, simulated (100,000 trials per cell).

| Goals | VER-M, k=2 | VER-M, k=2, given edits | VER-C, k=2 | VER-M, k=3 | VER-M, k=4 |
|---|---|---|---|---|---|
| 2 | 9.8 | 15.3 | 5.5 | 23.9 | 38.9 |
| 5 | 22.6 | 24.6 | 13.1 | 49.5 | 70.8 |
| 10 | 40.1 | 40.4 | 24.6 | 74.5 | 91.5 |

Table: Table 5. Exact share of rounds needing review (%) by number of goals, p = 0.05. "Given edits": among rounds in which someone edited.

Goal-level review costs more than field-level review at every point, but the gap grows with *p* only for two professionals and stops growing for k = 3 and k = 4 as both policies saturate, so H8.1 is partially supported. Our preregistered threshold for practical defensibility was a review rate below 10% at *p* ≤ 0.05 with two professionals and two goals. It is met by a narrow margin (9.8% exactly; simulated 9.77%, 95% CI [9.59, 9.95]), but only because rounds without any edit count in the denominator: among rounds with edits the rate is 15.3%. It fails with three professionals and with more goals: with ten goals, *p* must stay below 0.0105 to keep two professionals under 10%. Tables 4 and 5 map the cost over *p* because the co-editing probability of school teams is unknown. The closest evidence is from another domain: in about 14,000 Etherpad documents, simultaneous edits to common parts were very rare but edits to them at different times were common [D'Angelo et al. 2018], which is what opens a review here.

## 6. The shared core under the testbed, and the app on an Android emulator

**The shared core under the testbed (E2b).** The Android app and the testbed share one TypeScript core (`core/`), so the earlier results, obtained with a separate reference client, do not carry over by assumption. Run as the testbed client in every earlier scenario (S1–S5P, same seeds, ten repetitions: 130 trials, 77,100 records, 120 forced crashes), the core lost 0 records and duplicated 0 (upper bounds 2.3% per trial, nominally 0.0039% per record). The same client against a server without deduplication duplicated records in 10/10 trials when killed between acknowledgement and deletion (P2), so the crash points sit where the protocol is vulnerable. Against the reference client, only local write latency differed after Holm's correction (0.023–0.058 ms more per write).

**The app's record path on an emulator.** No Android device was available, so the app ran on an emulator (Android 14, x86_64 image). The evaluation app exercises the outbox path for activity records only; it does not run the PEI client, so PEI reconciliation on Android is not tested. The emulator runs the same APK, SQLite and process lifecycle, and `am force-stop` kills the process as on a device; it stands in for process kills and network faults, not for latency, power loss or vendor-specific process killing. Across 379 trials of S2, S3, S4 and a drain-kill scenario S5D (304,200 records, three runs), the app lost 0 records, duplicated 0 and left 0 pending (upper bounds 0.8% per trial, nominally 0.0010% per record).

**A harness defect, and a rerun.** Our harness sent a command re-enabling the network at the start of every trial. The 30 S2 trials of our first run therefore ran online (drains of 0.5–1.5 s), and so, most likely, did the 30 S5D trials of the second run in which no kill fired: the proxy refused no request in them, and every record arrived in the batch size of the recording command (20) rather than of the resumed drain (40–50). In S5D that command raced with the one cutting the network, which plausibly explains why most of its trials had an outage; the old logs cannot order the two. These 60 trials count only as integrity checks with the network up. S3 toggles the network throughout and was not rerun; its first-run trials did not count refused requests. The fixed harness records refused requests and deliveries at reconnection and accepts a trial as an outage test only if requests were refused and nothing arrived before reconnection; all 80 trials of a rerun (30 of S2 and 50 of S5D) passed (2–23 refused requests each), with 0 records lost, duplicated or pending.

In S5D the app records 1,000 activities offline, the network returns, and the harness kills the process as soon as the server receives a new record, relaunches it and repeats, three times per trial; recording uses batches of 20 and the resumed drain batches of 50. Over both S5D runs the harness made 657 kills on a live, draining process in 219 trials (507 in 169 and 150 in 50; upper bounds 1.4% per trial and, assuming independent kills, 0.45% per kill); one planned trial of the first S5D run left no result line, for a reason we did not establish. Kills fell early in the drain, with 2–45% of the records already delivered (median 5%). In the instrumented trials the proxy dropped 944 responses and 41 requests and refused 4,060 during outages, and the unique key absorbed 64,320 redelivered arrivals (11,400 in S4, 52,920 in S5D). These counts show pressure on deduplication, not a counterfactual: the control without deduplication ran in the testbed only.

The platform exposed two integration defects that neither the testbed nor the model could reach. The 10 kills of our first schedule landed during local writes (753 records, none committed lost) and are not counted above.

## 7. Related work

**Preserve, coordinate or converge.** Concurrent edits of interdependent data admit three answers. The first preserves alternatives for a later decision: version vectors detect concurrency since LOCUS [Parker et al. 1983], Bayou added dependency checks and merge procedures [Terry et al. 1995], CouchDB exposes losing revisions [Apache CouchDB 2025], Schiefer et al. [2022] keep conflicting edits in separate histories, and Semenov and Aksenov [2026] derive conflicts from semantic dependencies. Our goal-level unit is a coarse, fixed instance of that idea; the protocol adds resolutions guarded against late alternatives, and this paper adds their cost in reviews. The second coordinates: LoRe [Haas et al. 2023] and ConLoc [Köhler et al. 2025] coordinate only operations that may violate invariants, which makes those unavailable offline. The third converges with CRDTs [Shapiro et al. 2011a], among them the multi-value register [Shapiro et al. 2011b; Stewen and Kleppmann 2024], and in local-first applications [Kleppmann et al. 2019].

**Mobile and low-connectivity synchronization.** Simba offers tunable consistency for mobile apps [Perkins et al. 2015] after showing that popular apps lose data under failures [Go et al. 2015]; Open Data Kit collects forms offline [Hartung et al. 2010]; Kolibri's Morango detects conflicts and leaves resolution to the application [Learning Equality 2020]. In this workshop, Matias and Macêdo [2026] buffer IoT data at the edge with store-and-forward, and Custódio and Rodrigues [2026] compare fault-tolerance strategies for MQTT middleware by loss and duplication. None addresses interdependent fields or review cost.

**Idempotence and retention.** Idempotence makes retries safe [Helland 2012]; an HTTP idempotency-key header is being standardized [Jena et al. 2026], and the outbox keeps accepted events from being left unsent [Richardson 2018]. RIFL turns at-least-once RPCs into exactly-once ones with durable completion records collected below each client's acknowledged prefix [Lee et al. 2015]; Andreakis [2026] shows that outbox recovery needs acceptance evidence at the destination and that finite retention reopens duplication. We verify the same collection rule with offline batches and human review.

**Formal methods and implementations.** TLA+ found defects that testing missed in production systems [Newcombe et al. 2015]; trace validation checks executions against specifications [Cirstea et al. 2024] and runs in continuous integration for a consensus system [Howard et al. 2024]. In this workshop, Peixoto and Mendizabal [2025] provide TLA+ primitives for lossy, duplicating links and Pazin and Dotti [2025] a Heard-Of framework; our model encodes losses and duplicates directly and could be rebuilt on the former.

## 8. Threats to validity

**Construct.** Several zero-failure results hold by construction, and we report them as verifications of the implementation. `NoLostEdit` tracks operation identities, not field values; `NoSilentOverwrite` and the final-state criterion are our definitions, and the latter counts a value as kept if the reviewer saw it, whatever the decision; review attempts count automated decisions, not human effort. The review-cost model assumes independent professionals and uniform choice of goals and fields; correlated editing (before a team meeting, for instance) would raise co-editing.

**Internal.** Model checks are finite (x7 is incomplete) and do not prove refinement of the code; trace validation relates model and server only within the behaviors the testbed produced, the fence met delayed duplicates only in the model and in a scripted server test, and server crashes are covered by the earlier restart test, not by the model. On the emulator, kills covered the early part of the drain only; later crash points are covered by the testbed. MV-M is our implementation: the register's definition says which siblings a write supersedes, but not how the new value is built, so what survives an edit over siblings depends on the client; MV-F shows one alternative.

**External.** S6 and S7 use synthetic workloads with two professionals (three in the third step of S7); four appear only in the analytical model. No physical device, school network or power cut was tested, and the emulator says nothing about PEI reconciliation on Android.

## 9. Conclusion

**Each mechanism has a narrower role than we claimed.** The base-version check detects concurrent edits and, without the memo, also prevents double application; chaining lets a device apply several offline edits without conflicting with itself; the memo keeps a lost acknowledgement from becoming a spurious review. Pruning the memo on acknowledgement alone reopens false conflicts through delayed copies (model and server mutant); a per-device watermark fence, as in RIFL, suffices. Liveness requires that a reviewer can re-read a conflict.

**A multi-value register matches the protocol except when someone rewrites a field under review.** Our per-goal register matches it on safety and review once both send the same granularity of message. When a professional edits a goal in conflict, it supersedes the alternatives without a recorded review, about half of them in fields the edit did not touch. A per-field register with a goal-level flag avoids those, keeps the goal under review unless the edit rewrites a concurrently edited field, and matched the protocol on edits to untouched fields. The remaining difference is a review policy, not a limitation of CRDTs: with a register, the interface must show the alternatives or block such rewrites, while the protocol keeps the edit as one more alternative. Its client metadata also does not grow with the team.

**Under the synthetic model and our 10% threshold, goal-level review is affordable only for two professionals with two goals and rare co-editing**, and the co-editing probability of real teams, which decides the design, remains unmeasured.

**Two lessons apply beyond this protocol.** Comparisons between reconciliation schemes should fix message granularity before attributing differences to the policy, and count losses in the final state, not on receipt. And zero failures are evidence only when the faults are shown to have hit the protocol where it is vulnerable: recording injected faults and the state at each crash exposed a kill schedule of ours that missed its target and a harness defect that left 60 emulator trials without the outage they were meant to test.

**Future work.** The preregistered field experiments remain: the same scenarios on physical entry-level devices (H6.1, H6.2), school network traces replayed against the protocol (H6.3), power cuts during local writes (H6.4), the PEI client on Android, and a measurement of how often professionals edit the same goal between synchronizations.

## Declaration on the use of generative AI

As required by the SBC Code of Conduct for Authors (item 2.III), we declare the use of generative AI. Claude (Anthropic, Opus-class models, 2026) was used under the authors' direction to write and debug code (TLA+ models, trace validation, testbed extensions, the evaluation app and its harness, analysis scripts), to propose procedures that the authors approved and preregistered, to redraw Figure 1, and to draft and revise the English text. Pre-submission critiques of a previous version were produced with ChatGPT (OpenAI) and Claude, and the authors decided which changes to adopt. Undermind was used to search the literature. Every number in the text is produced by scripts from the result files in the artifact, and the references were checked against their DOI or URL; the authors reviewed code, results and text, take full responsibility for the content, and list no AI tool as author.

## References {.unnumbered}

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

Thereza, W. B., Bastos, P. A. C. and Coelho, U. M. (2026). Registros pedagógicos sob conectividade intermitente: avaliação de um protótipo do núcleo de sincronização de uma arquitetura offline-first para aplicativos educacionais voltados ao TEA. In Anais da ERI-GO 2026, SBC (to appear).
