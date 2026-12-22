---
title: "Retries, Chains and Reviews: Model Checking and Measuring an Offline-First Reconciliation Protocol for Individualized Education Plans"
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
**Abstract.** Apps for autistic children must keep activity records and the individualized education plan (PEI) consistent across devices in schools with intermittent connectivity. We retest a synchronization protocol we proposed earlier. Model checking in TLA+ shows that the server's operation memo prevents false conflicts after lost acknowledgements, while chaining alone prevents double application. A multi-value register CRDT matches the protocol in preservation and review once message granularity is equalized. With two professionals and co-editing probability 0.05, 9.77% of synchronization rounds need human review; with three, 24.10%. We also correct the earlier statistics and test the Android app on an emulator under crashes and network faults.
:::



## 1. Introduction

Structured teaching of autistic children relies on recording every trial, and those records drive the review of the individualized education plan (PEI), a document written jointly by teachers and therapists [Cooper et al. 2020]. Brazilian schools, rural ones in particular, often lack reliable Internet access for pedagogical use [CGI.br 2026]. An app that loses a record, duplicates it, or silently drops one professional's edit to the plan distorts the data the team uses to decide what to teach next.

In earlier work [Thereza et al. 2026] we proposed a synchronization core with two paths (Section 2): a transactional outbox with idempotent insertion for immutable activity records, and, for the PEI, per-goal versions with operation chaining, explicit conflicts that keep every alternative, guarded reviewer resolutions and a server-side memo of operation outcomes. A seeded fault-injection testbed showed no lost or duplicated records in 130 runs and no lost PEI edits in 1,600 HTTP trials.

That evaluation left three questions open. Which mechanism prevents which failure? A statistical ablation of the memo cannot say whether it is needed for safety or only for answering retries. Is a bespoke protocol needed at all? A multi-value register CRDT [Shapiro et al. 2011b] also preserves concurrent values, without a memo. And what does goal-level reconciliation cost in human reviews?

None of the mechanisms is new: outboxes, idempotency keys, optimistic concurrency and multi-value registers are established, and recent local-first work already argues that the unit of conflict should follow semantic dependencies between fields [Schiefer et al. 2022, Semenov and Aksenov 2026]. The contributions are therefore analytical:

- a TLA+ specification of the protocol, checked exhaustively within bounds of up to three devices or three edits per device (with three devices, the extended model only partially), with batched requests, delayed duplicates and liveness, and validated against 2,005 server events of 200 executions of the implementation (Section 4): chaining alone prevents double application, the memo makes a retry receive its original answer, and the memo can be bounded only with a per-device watermark fence;
- a paired comparison with a per-goal multi-value register, which matches the protocol on preservation and review once message granularity is equalized (Section 5.2);
- a sensitivity analysis of the share of synchronization rounds that need human review, as a function of co-editing probability and team size (Section 5.3);
- a corrected reanalysis of the earlier results (Section 5.1), a run of the core shared with the Android app under the full testbed, and a run of the app itself on an Android emulator under process crashes and network faults (Section 6);
- [PENDING-FIELD] device, school-network and power-cut experiments (Section 6.1).

The hypotheses of Sections 5 and 6 were preregistered; the model extensions and the trace validation of Section 4 were added after a literature review and are reported as verification results.

## 2. System model and protocol

We summarize the protocol of [Thereza et al. 2026] only as far as the new results need it.

**System model.** A small team (a teacher and one to three therapists) shares one child's PEI. Each professional uses one device. Devices are crash-recovery with durable local storage (SQLite in WAL mode with `synchronous=FULL`); the server is crash-recovery with a durable database. The network may drop requests, drop responses, delay messages and be unavailable for long periods; it does not corrupt or forge messages. Clocks are not trusted for ordering. All devices synchronize through one server.

**Retention and review.** By default the server keeps every operation outcome; Section 4.1 shows how to bound it, and the reference server implements that rule as an option. Liveness assumes that the reviewer can re-read a conflict after a stale rejection (Section 4.2).

**Records.** Each record receives a UUID and a per-device sequence number and is written to the local database and to the outbox in the same transaction. The server inserts by UUID under a UNIQUE constraint and orders by (device, sequence).

**PEI.** The unit of reconciliation is the goal. An edit carries `(opId, baseVersion, prevOpId)`. The server applies it if `prevOpId` equals the last applied opId of that goal, or, when there is no `prevOpId`, if `baseVersion` equals the current version. Otherwise it opens a conflict `(id, rev)` holding the current state and the incoming edit; while the conflict is open, further edits become alternatives and increment `rev`. A resolution names the `(id, rev)` it examined and is rejected as stale if `rev` changed. The server stores the first outcome of every opId and resolution identifier and returns it on retries (the *memo*).

![Figure 1. The synchronization core as implemented in `core/` and the reference server. P1–P3 are the crash points of scenario S5P. Components of the original architecture that were not implemented or evaluated (connectivity monitor, telemetry, object storage, authentication) are omitted.](../figs/fig_sync_core.png){width=100%}

**Policies compared.** As in the earlier paper, LWW-D and LWW-C are last-writer-wins per document and per field; VER-C and VER-M are the versioned protocol with the field and the goal as unit, and VER-M is the proposal. This paper adds **MV-M**, a state-based multi-value register per goal: a write creates a sibling `(versionVector, value)` that dominates every sibling it has seen, and the join keeps the union minus dominated siblings. A goal with two or more siblings is in review, and the reviewer's choice is an ordinary dominating write. The join is idempotent, commutative and associative (checked on 2,000 random triples), so retries need no memo.

## 3. Methodology

**Preregistration.** Hypotheses H5–H8, metrics, tests and refutation criteria were registered in `PREREG.md` before the new experiments, and ten deviations are dated there. Two added measurements after first results, both reported next to the preregistered ones: a batched VER-M run, because the comparison of review rounds was confounded by message granularity (Section 5.2), and a 30-round metadata measurement, because one round favors the CRDT. No hypothesis or refutation criterion was changed.

**Statistics.** We report the Hodges–Lehmann shift between groups with the interval derived from the Mann–Whitney *U* distribution, exact for small samples without ties and asymptotic otherwise [Hollander et al. 2014], Holm's correction across each family of comparisons, and one-sided Clopper–Pearson 95% upper bounds for zero counts.

**Artifact.** The earlier artifact is kept unchanged on a frozen branch. The new code shares one TypeScript synchronization core (`core/`) between the Node.js testbed and the Android app, so the device experiments exercise the same code that the testbed measures.

## 4. Model checking the PEI protocol

**Model.** `SyncPEI.tla` models one goal, since the protocol treats goals independently. A device creates edits; the server processes the head of a device's queue, and the response may be lost, leaving the operation at the head to be retried with the same identifier; a device refreshes its replica; and the reviewer reads the open conflict and sends a resolution, whose response may also be lost. Field values are abstracted away, and the constant `Memo` switches the server memo on or off.

**Invariants.** `NoDoubleApply`: no opId is applied twice. `NoLostEdit`: every acknowledged edit was applied or preserved. `NoFalseConflict`: no edit is both applied and preserved, which is what a retry of an applied edit produces when it opens a conflict against the device's own write. `StaleResolutionRejected` and `NoDoubleResolution` cover resolutions. `NoLostEdit` and `StaleResolutionRejected` hold almost by construction; the informative invariants are `NoDoubleApply` and `NoFalseConflict`.

**Results.** Table 1 lists the configurations, all checked exhaustively by TLC (breadth-first).

| Model | Devices | Edits/device | Memo | Result | Distinct states |
|---|---|---|---|---|---|
| m1 | 2 | 2 | on | no violation | 21,850 |
| m2 | 2 | 2 | off | `NoFalseConflict` violated (4-state trace) | — |
| m3 | 2 | 2 | off, without `NoFalseConflict` | no violation | 166,567 |
| m4 | 2 | 3 | on | no violation | 1,097,947 |
| m5 | 3 | 2 | on | no violation | 8,695,431 |

Table: Table 1. TLC results. In every model, the bounds on lost responses and on reviewer reads equal the bound on edits per device.

The counterexample of m2 is short: an edit is applied, its response is lost, and the retry no longer matches the chain, because the goal's last opId is now that very edit, so the server opens a conflict against the device's own write. This is the path behind the false conflicts measured in the earlier ablation, now derived from the specification.

m3 is the result we did not anticipate: with the memo off and `NoFalseConflict` removed, every other invariant holds, including `NoDoubleApply`, because chaining already rejects the retry. **The memo is not a safety mechanism against duplication; it is what makes a retry receive the correct answer.** Without it, the failure is a spurious review, not a corrupted plan.

### 4.1 Batches, delayed duplicates and a bounded memo

`SyncPEI` sends one operation per request and keeps every memo entry forever. A second module, `SyncPEIx.tla`, separates sending, processing and responding; lets a request carry the device's whole queue, as in the batched runs of Section 5.2; lets the network deliver a delayed copy of an old request; and adds two rules for discarding memo entries. In both, each request reports the device's *watermark*, the number of responses it has received. Under *collection on acknowledgement* the server deletes memo entries below the watermark; under the *watermark fence* it also discards, without evaluating them, operations below it.

| Model | Request | Memo collection | Checked | Result | Distinct states |
|---|---|---|---|---|---|
| x1 | one operation | none | safety | no violation | 1,250,249 |
| x2 | whole batch | none | safety | no violation | 1,813,195 |
| x3 | whole batch | on acknowledgement | safety | `NoFalseConflict` violated (9-state trace) | — |
| x4 | whole batch | watermark fence | safety, bounded memo | no violation | 1,813,195 |
| x5 | whole batch, memo off | — | safety | `NoFalseConflict` violated (7-state trace) | — |
| x6 | whole batch | watermark fence | liveness | no violation | 2,113,671 |
| x7 | whole batch, 3 devices | watermark fence | safety | no violation up to depth 25 (incomplete) | 123,332,154 |
| x8 | whole batch, 3 edits/device | watermark fence | safety | no violation | 68,290,557 |
| x9 | as x6, one reviewer read | watermark fence | liveness | `ConflictsClose` violated | — |

Table: Table 2. Extended model. Unless noted, two devices with two edits each, at most two lost messages and one delayed duplicate; x7 and x8 allow one lost message; the search of x7 was stopped after 40 minutes.

Batching preserves every invariant (x2), and so does a delayed duplicate while the memo is kept (x1, x2). The memo cannot be pruned on acknowledgement alone (x3): an edit is applied and acknowledged, the device reports it, the server deletes the entry, and a delayed copy of the old request is evaluated again as a conflict against the device's own write. This is the bounded-retention problem that Andreakis [2026] identifies for outbox recovery, in client-server form. With the fence (x4) every invariant holds and the memo keeps only operations above each watermark (`MemoBounded`), so its size depends on the operations in flight, not on the history. The reference server implements the fence as an option.

### 4.2 Liveness

Under weak fairness for sending, processing, responding and reviewing, with bounded losses, x6 verifies that every queue drains, every edit is acknowledged and every conflict is closed. The control x9 shows what the last property depends on: with a single reviewer read, a stale rejection leaves the conflict open forever, so the reviewer must be able to re-read a conflict, which the earlier paper did not state.

### 4.3 Validating the implementation against the model

Following Cirstea et al. [2024], the reference server logs every decision in order (operation, chain, base version, result, and whether the answer came from the memo), and `SyncPEITrace.tla` replays the server logic of `SyncPEI`: TLC accepts a trace only if each event is exactly the step the specification allows. All 2,005 events of 200 S7 executions (single operations and batches, 0% and 30% of responses lost) were accepted. A trace with one result changed was rejected, and traces of the server without memo were rejected by the specification with memo and accepted by the one without it, where they violate `NoFalseConflict`: the false conflicts of Section 5.2 are behaviors of the specification, not testbed artifacts.

With the fence enabled, 200 further executions (4,006 events) were accepted with `NoFalseConflict` and `MemoBounded` checked at every step, and rejected by the specification without collection; no operation was lost and all devices converged. The live memo never exceeded 2 entries with single operations and 8 with batches, against up to 10 operations per execution. No delayed duplicate reached the server in the testbed, so the fence itself was exercised only in the model.

**Limits.** All checks are bounded, and x7 is incomplete. Trace validation covers the server, with device and network behavior as observed inputs from the testbed, not from devices. Server crashes are covered by the restart test of the earlier paper, not by the model.

## 5. Testbed experiments

### 5.1 Reanalysis of the earlier evaluation

We reran the analysis of the published raw data (unchanged on the frozen branch) with the estimator, interval and correction of Section 3. Of 28 comparisons between the non-idempotent queue (V2) and the proposal (V3) on cost metrics, 3 had *p* < 0.05 uncorrected and 2 remain after Holm's correction, both on server processing time per record (the earlier paper reported the three uncorrected ones): in S2, the proposal costs 0.0020 ms more per record (95% CI [0.0013, 0.0026]; median of V2 0.012 ms), and in S4 with 10% of responses lost, 0.0017 ms more ([0.0009, 0.0026]). The cost of deduplication is detectable and negligible in absolute terms; no client-side metric differs.

The zero losses and duplicates of V3 over 77,100 records in 130 runs give one-sided 95% upper bounds of 0.005% per record and 2.8% per run. The absence of duplicates follows from the UNIQUE constraint and the ordering from a sequence the client generates in order: they verify the implementation, not an emergent property, as do the preservation and coherence columns of Table 3.

**Correction.** The earlier paper states that, without the memo, fewer than two thirds of new edits were applied after propagation. The metric counted the response *seen by the client*, overwritten on each retry: most of the remaining edits had been applied at the first attempt and the retry opened a false conflict, the m2 trace above. The client received an *applied* confirmation for fewer than two thirds of the new edits.

### 5.2 The protocol against a multi-value register CRDT

**Workloads.** S6 is the simulation of the earlier paper (10,000 trials per clock-skew setting; two professionals edit two goals of three fields offline and synchronize), with MV-M added on the same random stream. S7 runs the HTTP services with 200 trials per configuration, 5% of requests lost, 0–30 ms delay, and 0% or 30% of responses lost.

| Policy | Single-author field lost | Concurrent discarded silently | Concurrent preserved | Incoherent goals | Trials with review | Bytes per edit (1 round) |
|---|---|---|---|---|---|---|
| LWW-D | 44.3% | 100.0% | 0.0% | 0.0% | 0.0% | -- |
| LWW-C | 0.0% | 100.0% | 0.0% | 100.0% | 0.0% | -- |
| VER-C | 0.0% | 0.0% | 100.0% | 92.6% | 47.0% | 14.1 |
| VER-M | 0.0% | 0.0% | 100.0% | 0.0% | 82.9% | 14.3 |
| MV-M | 0.0% | 0.0% | 100.0% | 0.0% | 82.9% | 9.0 |

Table: Table 3. S6, no clock skew (10,000 trials). Skews of ±600 s give the same picture.

**Preservation and review.** In S6, MV-M and VER-M preserve every concurrent edit, keep every goal coherent and open reviews in an identical set of trials. In S7, MV-M lost 0/1081 and 0/1072 final edits, converged in 200/200 trials and opened no false conflict (0/200) *without any memo*, whereas VER-M without memo had false conflicts in 143/200 trials at 30% response loss. For safety, the CRDT is at least as good as the proposal.

| Policy | Memo | Ops per request | Lost edits | False-conflict trials | Edits resent | Review attempts per trial | Stale resolutions |
|---|---|---|---|---|---|---|---|
| MV-M | not needed | goal state | 0/1072 | 0/200 | 396 | 1.18 | 0/235 |
| VER-M | on | 1 (earlier paper) | 0/1403 | 0/200 | 682 | 1.75 | 60/351 |
| VER-M | on | whole batch | 0/1403 | 0/200 | 407 | 1.18 | 0/235 |
| VER-M | off | 1 (earlier paper) | 0/1391 | 143/200 | 713 | 2.88 | 155/575 |

Table: Table 4. S7, 30% of responses lost (200 trials per row). Lost edits count final edits for MV-M and operations for VER-M.

**Review rounds and message granularity.** With one operation per request, as in the earlier paper, VER-M needed 1.75 review attempts per trial against 1.18 for MV-M (Hodges–Lehmann shift MV-M − VER-M -1.00, *p* < 0.001), and 60/351 of its resolutions were stale. The comparison was unfair: MV-M ships the whole goal state in one message, so the reviewer never reads a conflict about to receive an alternative already in flight. When VER-M also sends the whole batch, the two are indistinguishable (1.18 attempts; HL 0.00, *p* = 1.000) and no resolution is stale (0/235). The stale resolutions of the earlier evaluation came from the message format, not from the reconciliation policy.

**Metadata.** In one round MV-M carries fewer bytes per edit (9.0) than VER-M (14.3), refuting our expectation. Over 30 rounds (*p* = 0.05, 1,000 trials) version vectors grow: MV-M reaches 23.2, 31.2 and 38.5 bytes per edit for two, three and four professionals, while VER-M reaches 18.0 for every team size. Neither matters for bandwidth.

**What remains of the proposal.** The CRDT matches the proposal on every safety and review metric. What remains are engineering arguments: an auditable server-side history, a client without version vectors, and metadata that does not grow with the team. We no longer claim a dependability advantage.

### 5.3 Sensitivity of goal-level review cost

**Model.** Each of *k* professionals touches each of the two goals with probability *q* = √*p*, so that a pair touches the same goal with probability *p*; a professional who touches a goal edits one or two of its fields at random. VER-M and MV-M open a review on a goal touched by two or more professionals; VER-C only if two professionals touched the same field. We computed the probability of at least one review exactly, by enumeration, and simulated 100,000 trials per point. Of 30 checks (15 grid points for each version policy), 1 exact value fell outside the simulated 95% interval, in line with chance. MV-M and VER-M gave identical counts at every point, as expected.

| *p* | VER-C, k=2 | VER-M, k=2 | VER-C, k=3 | VER-M, k=3 | VER-C, k=4 | VER-M, k=4 |
|---|---|---|---|---|---|---|
| 0.01 | 1.16 | 2.08 | 3.11 | 5.45 | 6.00 | 10.15 |
| 0.05 | 5.48 | 9.77 | 14.46 | 24.10 | 25.13 | 38.89 |
| 0.10 | 10.89 | 18.99 | 26.61 | 41.51 | 43.36 | 61.07 |
| 0.20 | 20.95 | 35.85 | 46.33 | 66.56 | 67.47 | 84.35 |
| 0.50 | 47.85 | 75.13 | 81.86 | 95.70 | 95.12 | 99.38 |

Table: Table 5. Trials with at least one review (%), simulated, 100,000 trials per cell.

Goal-level review costs more than field-level review at every point, as preregistered, but the gap does not grow monotonically with *p*: it widens up to *p* ≈ 0.1–0.2 and then narrows as both policies saturate. Our preregistered threshold for practical defensibility was a review rate below 10% at *p* ≤ 0.05 with two professionals. It is met by a narrow margin (9.77%, 95% CI [9.59, 9.95]) and fails with three professionals (24.10%). Goal-level reconciliation is therefore defensible only for small teams whose members rarely edit the same goal between synchronizations. Because the co-editing probability of school teams is unknown, Table 5 is a sensitivity analysis, not an estimate. We found no measurement for structured plans. The closest evidence comes from another domain: in about 14,000 Etherpad documents, half had a single author and simultaneous edits to common parts were very rare, but collaborators often worked on common parts at different times [D'Angelo et al. 2018]. Asynchronous work on the same goal between synchronizations is exactly what opens a review here, so that evidence does not pin *p* down. Measuring it in schools is part of the field study.

## 6. The shared core under the full testbed, and on devices

**The shared core under the testbed (E2b).** The Android app and the testbed share one TypeScript core (`core/`), so the integrity results of the earlier paper, obtained with a separate reference client, no longer carry over by assumption. Run as the testbed client in every earlier scenario (S1–S5P, same seeds, ten repetitions: 130 trials, 77,100 records, 120 forced crashes), the core lost 0 records and duplicated 0 (upper bound 0.005% per record). The same client against a server without deduplication duplicated records in 10/10 trials when killed between acknowledgement and deletion (P2), so the crash points sit where the protocol is vulnerable. Against the reference client on the same machine, 4 of 30 cost comparisons differed after Holm's correction, all in local write latency (0.023–0.058 ms more per write, three orders of magnitude below the 100 ms threshold of H6.2). The core's tests also exposed a defect absent from the reference client: with two concurrent drainers, one could spin without yielding while the other held every pending record in flight. A regression test now fails without the fix.

**The app on the Android stack (emulator).** No Android device was available for this version, so the app ran first on an emulator (Android 14, x86_64 image). The emulator runs the same APK, the platform's SQLite and the Android process lifecycle, and `am force-stop` kills the process as on a device. For process crashes and network faults it is a valid stand-in, because atomicity under process death does not depend on the storage hardware; for latency, power loss, battery management and vendor-specific process killing it is not, and these stay with Section 6.1. Across 309 trials of S2, S3, S4 and a drain-crash scenario S5D (243,853 records), the app lost 0 records, duplicated 0 and left 0 pending (upper bound 0.0012% per record). In S5D the app records 1,000 activities offline, the network returns, and the harness kills the process as soon as the server starts receiving, relaunches it and repeats, three times per trial: 507 kills hit a live, draining process (upper bound 0.59% failures per kill). As a positive control, the server received 53,020 records more than once in 248/249 instrumented trials; without the unique key each would be a duplicate. Running on the platform exposed two integration defects that neither the testbed nor the model could reach: the app read a table before creating it, and a command arriving while the previous one was finishing was silently dropped. Our first kill schedule also missed its target, landing during local writes rather than draining; we report those 10 kills separately (no committed record lost) and replaced the scenario.

### 6.1 Devices, real networks and power cuts [PENDING-FIELD]

**Android (H6.1, H6.2).** The core of Section 2 runs inside an Expo/React Native app with the device's SQLite. A PC-side harness drives it over `adb` deep links through the same fault-injection proxy and compares the app's ground-truth table, written in the same transaction as each record, with the server. Scenarios S2, S3, S4 and S5D (the app killed three times during draining, then resumed) run ten times on an entry-level and a mid-range device. *[results: lost/duplicated records with Clopper–Pearson bounds; p95 of local write latency per model against the 100 ms threshold]*

**School networks (H6.3).** A probe left in each school issues one HTTP request every 30 s for five school days and records only success and round-trip time. Traces are summarized (fraction of time offline, number and length of outages, RTT) and replayed with `tc netem`. *[results: trace summary per school; V3 integrity under replay; Spearman correlation between offline fraction and V1 losses, with V1 run in the testbed client behind the same interface]*

**Power cuts (H6.4).** A Linux board with an SD card writes one record per transaction and reports each committed sequence number over UDP; a relay cuts power at random instants; after reboot, `PRAGMA integrity_check` and the stored sequence are compared with the last number reported before the cut. *[results: N cuts, integrity, lost committed records; SD card brand/model]*

## 7. Related work

**Preserve, coordinate or converge.** Concurrent edits of interdependent data admit three answers. The first preserves alternatives for a later decision: version vectors detect concurrency since LOCUS [Parker et al. 1983], Bayou added dependency checks and merge procedures [Terry et al. 1995], CouchDB exposes losing revisions to the application [Apache CouchDB 2025], Schiefer et al. [2022] keep conflicting edits in separate histories for users to reconcile, and Semenov and Aksenov [2026] detect conflicts from semantic dependencies between operations, even across fields. Our goal-level unit is a coarse, fixed instance of that idea; the protocol adds resolutions guarded against late alternatives, and this paper adds their cost in reviews. The second coordinates: LoRe [Haas et al. 2023] and ConLoc [Köhler et al. 2025] coordinate only operations that may violate invariants, which makes those unavailable offline. The third converges with CRDTs [Shapiro et al. 2011a], among them the multi-value register [Shapiro et al. 2011b; Stewen and Kleppmann 2024], JSON documents [Kleppmann and Beresford 2017] and local-first applications [Kleppmann et al. 2019], including at the edge under intermittent connectivity [Herrera et al. 2026].

**Mobile and low-connectivity synchronization.** Simba offers tunable consistency for mobile apps [Perkins et al. 2015] after showing that popular apps lose or corrupt data under failures [Go et al. 2015]; Open Data Kit collects forms offline [Hartung et al. 2010]; Kolibri's Morango detects conflicts from record histories and leaves resolution to the application [Learning Equality 2020]. In this workshop, Matias and Macêdo [2026] buffer IoT data at the edge with store-and-forward, and Custódio and Rodrigues [2026] compare fault-tolerance strategies for MQTT middleware by loss and duplication. None addresses interdependent fields or review cost.

**Idempotence and retention.** Idempotence makes retries safe [Helland 2012]; an HTTP idempotency-key header is being standardized [Jena et al. 2026], and the outbox keeps accepted events from being left unsent [Richardson 2018]. Andreakis [2026] shows that outbox recovery needs acceptance evidence at the destination and that finite retention of it reopens duplication; Section 4.1 is the client-server counterpart.

**Formal methods and implementations.** TLA+ found defects that testing missed in production systems [Newcombe et al. 2015]; trace validation checks executions against specifications [Cirstea et al. 2024] and runs in continuous integration for a consensus system [Howard et al. 2024]. In this workshop, Peixoto and Mendizabal [2025] provide TLA+ primitives for lossy, duplicating links and Pazin and Dotti [2025] a Heard-Of framework; our model encodes losses and duplicates directly and could be rebuilt on the former.

## 8. Threats to validity

**Construct.** Several zero-failure results hold by construction, and we report them as verifications of the implementation. The review-cost model assumes independent professionals, uniform choice of fields and two goals; real plans have more goals and correlated editing (before a team meeting, for instance), which would raise co-editing.

**Internal.** Trace validation relates model and code on the server, within the behaviors the testbed produced; client code is covered by the core's tests, and the watermark fence met delayed duplicates only in the model. On the emulator, kills fell early in the drain (median 5% of records already delivered, at most 45%), so later crash points are covered only by the testbed; in 30 of 199 S5D trials draining did not start within 20 s of reconnection and no kill was made, and 1 trial produced no record. MV-M is our implementation; a production library could differ in metadata size but not in preservation and review, which follow from the register's definition.

**External.** S6 and S7 use synthetic workloads with two professionals; four appear only in the analytical model. Field results will cover few devices and schools in one Brazilian state.

## 9. Conclusion

We asked which mechanism prevents which failure, whether a bespoke protocol is needed, what goal-level reconciliation costs in reviews, and whether the guarantees survive outside the testbed. The answers change how the protocol should be described and how similar protocols should be evaluated.

**Each mechanism has a narrower role than we claimed.** Chaining, not the server memo, is what prevents an edit from being applied twice: with the memo removed, every safety invariant except `NoFalseConflict` still holds (m3). The memo's job is to give a retry its original answer; without it a lost acknowledgement turns into a conflict against the device's own write, which the model derives in 4 states and the testbed observed in 143/200 trials at 30% response loss. The memo can be bounded, but not by acknowledgement alone: a delayed copy of an old request then reopens the same false conflict (9-state counterexample, x3). A per-device watermark fence restores every invariant and bounds the memo by the operations in flight. This is the client-server form of the retention problem that Andreakis [2026] identifies for outbox recovery, and it applies to any service that keeps idempotency records: a retention window is safe only if requests older than the window are rejected, not re-evaluated. Liveness, finally, holds only if a reviewer can re-read a conflict after a stale rejection, an assumption the earlier paper did not state. Trace validation of 2,005 server events ties these results to the implementation.

**The protocol has no dependability advantage over a CRDT.** A per-goal multi-value register preserved every concurrent edit, converged and opened no false conflict without any memo, and opened reviews in exactly the same trials. The extra review rounds and stale resolutions that seemed to favor the CRDT (1.75 against 1.18 attempts per trial) disappeared once both sent the whole batch (1.18 attempts, 0/235 stale resolutions): they came from message granularity, not from the reconciliation policy. Comparisons between reconciliation schemes should therefore fix message granularity before attributing differences to the policy. What remains in favor of the protocol is engineering: an auditable history on the server, a client without version vectors, and metadata that stays at 18.0 bytes per edit while the register's grows to 38.5 with four professionals.

**Goal-level coherence is affordable only for small teams.** Treating the goal as the unit of conflict keeps a plan's fields consistent, but every goal touched by two professionals goes to review. With two professionals and co-editing probability 0.05, 9.77% of synchronization rounds need review, just inside our preregistered threshold of 10%; with three, 24.10%; with four, 38.89%. Field-level versioning lowers the rate to 5.48% for two professionals but leaves the goals incoherent (Table 3: 92.6%). The choice between the two is a trade between review load and coherence that only the co-editing probability of real teams can settle, and that probability has not been measured for structured plans. Measuring it in schools is the step that can decide the design.

**The guarantees hold on the platform, and the platform found defects the other methods could not.** The synchronization core shared by the testbed and the app lost and duplicated nothing over 77,100 records and 120 crashes in the testbed, and the app itself lost and duplicated nothing on an Android emulator over 243,853 records and 507 kills during draining (upper bounds 0.0012% per record and 0.59% per kill), while the server absorbed 53,020 redelivered records that would otherwise have been duplicates. Each layer of evaluation caught a different class of defect: the model exposed the unsafe memo pruning and the unstated liveness assumption; the core's tests exposed a drainer that could spin without yielding; and running on the platform exposed a table read before it was created and commands dropped while the app was busy. Instrumenting the fault injector, rather than reporting only the absence of failures, also caught an error of our own: a kill schedule that hit local writes instead of draining would otherwise have been reported as crashes during synchronization. Zero failures are evidence only when the faults are shown to have occurred where the protocol is vulnerable, and we recommend reporting injected faults, redeliveries absorbed and the state at each crash alongside integrity results.

**Next steps.** Beyond the limits of Section 8, the remaining evidence must come from the field: physical entry-level devices, school network traces replayed against the protocol, power cuts during local writes and, above all, how often professionals edit the same goal between synchronizations.

## Declaration on the use of generative AI

As required by the SBC Code of Conduct for Authors (item 2.III), we declare the use of generative AI. Claude (Anthropic, Opus-class models, 2026) was used under the authors' direction to write and debug code (the extended TLA+ model and the trace-validation modules, the testbed extensions, the Android evaluation app and its harness, and the analysis scripts), to propose experimental and analysis procedures, which the authors approved before execution and recorded in the preregistration, to redraw Figure 1, and to draft and revise the English text. Undermind was used to search the literature and check references. Every number in the text is produced by scripts from the result files in the artifact, every reference was checked against its DOI or URL; the authors reviewed code, results and text, take full responsibility for the content, and list no AI tool as author.

## References {.unnumbered}

Andreakis, A. (2026). Machine-checked dual-write recovery from a committed log. arXiv preprint. DOI 10.48550/arXiv.2608.00501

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

Herrera, N. I., Gómez-Torres, E. R., González, E. E., Toasa, R. M. and Baldeón, P. (2026). CAMS F Edge DTN: context-aware offline-first synchronization and local reasoning using CRDTs and MQTT-SN. Future Internet, 18(4):180. DOI 10.3390/fi18040180

Hollander, M., Wolfe, D. A. and Chicken, E. (2014). Nonparametric Statistical Methods. 3rd ed. Wiley, Hoboken.

Howard, H. et al. (2024). Smart casual verification of the Confidential Consortium Framework. In USENIX NSDI 24, pp. 259–276. arXiv:2406.17455

Jena, J., Dalal, S. and Tishkin, D. (2026). The Idempotency-Key HTTP Header Field. Internet-Draft draft-ietf-httpapi-idempotency-key-header-09 (work in progress), IETF. https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/

Kleppmann, M. and Beresford, A. R. (2017). A conflict-free replicated JSON datatype. IEEE TPDS, 28(10):2733–2746. DOI 10.1109/TPDS.2017.2697382

Kleppmann, M., Wiggins, A., van Hardenberg, P. and McGranaghan, M. (2019). Local-first software. In Onward! 2019. DOI 10.1145/3359591.3359737

Köhler, M. et al. (2025). Consistent local-first software: enforcing safety and invariants for local-first applications. IEEE Transactions on Software Engineering, pp. 53–65. DOI 10.1109/TSE.2024.3477723

Learning Equality (2020). Morango developer documentation. https://morango.readthedocs.io/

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

Thereza, W. B., Bastos, P. A. C. and Coelho, U. M. (2026). Registros pedagógicos sob conectividade intermitente: avaliação de um protótipo do núcleo de sincronização de uma arquitetura offline-first para aplicativos educacionais voltados ao TEA. In Anais da ERI-GO 2026.

