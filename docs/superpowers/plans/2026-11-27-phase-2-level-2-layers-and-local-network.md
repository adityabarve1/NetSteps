# NetSteps Phase 2 (Level 2: Layers and the local network) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking. Read `CLAUDE.md`, both skills in `.claude/skills/` and the Phase 1 plan's Tasks 16 to 21 before starting any task.

**Goal:** Build Level 2 "Layers and the local network": six full-depth lessons (OSI and TCP/IP, encapsulation, Ethernet and MAC addresses, switches, ARP, error detection), each with a step-through simulation, a try-it control, a lab, a 5-question quiz and a recap, plus the shared engine pieces they need: MAC addresses on devices, an Ethernet frame model, a learning switch, ARP with caches, an encapsulation model, parity/checksum/CRC maths, new terminal commands (`arp -a`, `ipconfig /all`, `getmac`, `ip link`, `ip neigh`) and a builder that shows switch MAC tables and ARP caches.

**Architecture:** Unchanged from Phase 1. New networking logic is pure TypeScript in `src/netcore/**` (already covered by the ESLint "no React" rule) or in each lesson's `logic.ts`. React components only render state produced by that logic. The Level 1 path-based `ping` (`src/netcore/network.ts`) stays as the source of truth for lab goals (`canPing`); a new frame-level LAN engine (`src/netcore/lan.ts`) produces frames, switch learning and ARP caches, and a property test proves the two agree on reachability.

**Tech Stack:** as Phase 1. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-18-computer-networks-learning-site-design.md` (§6 Level 2 row, §7 recipe, §8 simulation engine, §8b labs and the Level 2 row of the labs table, §10 progress rules, §12 phases). Phase 1 plan: `docs/superpowers/plans/2026-11-19-phase-1-platform-and-level-1.md`. Phase 1 ledger: `.superpowers/sdd/2026-11-19-phase-1-platform-and-level-1/progress.md`.

---

## Scope

**In scope (spec §6 Level 2 row, every topic kept):**

| Spec topic | Lesson id (fixed, from `src/content/levels/level2.ts`) | Folder `src/content/lessons/level2/` | Spec simulation idea |
| --- | --- | --- | --- |
| OSI and TCP/IP | `l2-osi-tcpip` | `osi-tcpip` | send a message down and up the layers |
| Encapsulation and headers | `l2-encapsulation` | `encapsulation` | (wrap and unwrap the headers) |
| Ethernet and MAC addresses | `l2-ethernet-and-mac-addresses` | `ethernet-and-mac-addresses` | (a frame on a shared segment) |
| Switches | `l2-switches` | `switches` | watch one learn its table |
| ARP | `l2-arp` | `arp` | (who has this IP?) |
| Error detection: parity, checksum, CRC | `l2-error-detection` | `error-detection` | flip a bit |

The ids above are permanent (CLAUDE.md). Note the Ethernet lesson id is `l2-ethernet-and-mac-addresses`, not a short form. Titles stay as in `level2.ts`; each lesson task sets only its own `minutes`, `built` and `labIds` there.

Spec §8b Level 2 labs: "Build a LAN with a switch and watch its MAC table" (Task 16 `lab-l2-switch-table`), "CRC practice" (Task 18 `lab-l2-crc-practice`), "On your own computer: `arp -a`" (Task 17). The optional Wireshark look is an owner question (Q2 below).

**Shared engine work (spec §8b: "each later level adds what it teaches"):** MAC addresses, Ethernet frames, switch ports, learning switch with flooding/forwarding/filtering/aging, ARP request/reply and caches, encapsulation sizes, parity/Internet checksum/CRC, Level 2 terminal commands, MAC table and ARP cache panels in the builder, bit-string and hex answers in practice problems.

**Carry-forwards from the Phase 1 ledger that belong here:** terminal realism (Unix output is Linux style; Linux prints nothing for a lost packet; Windows counts "Destination host unreachable" replies as Received; modern Windows "PING: transmit failed. General failure."; an address on your own subnet that nobody owns fails ARP and gives "Destination host unreachable", not "Request timed out"); builder start positions without a cable behind a device for 7 and 8 devices; SVG text too small at 320px (about 10 to 11 px effective in lessons 1.5 and 1.6); tests that hard-code "Level 2 is not built"; generalising the Level 1 cross-lesson integration test.

**Non-goals (Phase 2):** routers, default-gateway routing, subnetting maths, DHCP, `tracert` changes, `ip addr` (all Level 3); VLANs and spanning tree (Level 4, mentioned only as "later level"); hubs as a builder device (hubs appear only inside lesson simulations); switch MAC-table size limits and MAC flooding; any attack mechanics (ARP spoofing is named as a risk in theory only; Level 7 covers it as simulation only); IPv6 NDP beyond one "Go deeper" mention; Wi-Fi frame formats; new database tables or migrations (lab ids are text in `lab_progress`, so no schema change); new pages or routes.

## Definition of done

Same gates as Phase 1:

1. Every task: `pnpm check` passes with pristine output (no warnings, no skipped or `.only` tests). Never claim success without having run the command and read its output in that session.
2. Every UI change (builder panels, terminal, practice lab, each lesson): opened in `pnpm dev` (or `pnpm exec vite --port <n> --strictPort` in a worktree), exercised in light and dark theme at 1100px and at 320px, with what was seen written in the report.
3. Every lesson: an accuracy audit (Review Focus RF5) recorded in the task report, the lesson-writing checklist ticked, and an independent review that recomputes every number.
4. Phase done: `pnpm build` passes, Task 21's guest walkthrough works, the course map shows Level 2 with six linked lessons and progress counted over twelve built lessons, and Task 22's whole-branch review has no open Critical or Important finding.

---

## Global Constraints

- **pnpm only.** Never `npm`, `npx` or `yarn`; one lockfile; `pnpm dlx` for one-off tools. No new dependencies in this phase.
- React + Vite + TypeScript strict. Supabase is the only backend; the browser holds only `VITE_SUPABASE_ANON_KEY`; no service-role key anywhere. **No migration in this phase.** Never read `.env.local`; never run `pnpm rls:check` (owner-only).
- Lesson content lives in code. Lesson ids are never renamed. Lab ids (`lab-l2-*`) are permanent once shipped (they become `lab_progress.lab_id`).
- Product name only via `siteConfig.name` (`src/config/site.ts`).
- English only, British spelling (fibre, organisation, neighbour), as in Level 1.
- **Every lesson follows the 10-part recipe of spec §7** in the shape of the Level 1 template (`netsteps-coding` and `netsteps-lesson-writing` skills): hook, analogy (with "Where the comparison stops working"), at least 5 titled sections with at least one "Go deeper" block, the primary simulation inside the section it explains, try-it, practice lab, optional real-computer exercise, why it matters, 5-question quiz, recap (one line, 3 to 5 takeaways, cheat sheet table 8 to 10 rows), next-lesson link (rendered by the page).
- **Progress rules (spec §10)** are unchanged and implemented by the platform: a lesson completes when its primary simulation (id = `lesson.primarySimulationId`) reaches its last step AND the quiz is submitted; labs never gate completion; progress % = completed ÷ built lessons (twelve after this phase).
- **Pure logic:** no React in `src/netcore/**`, `src/content/lessons/**/logic.ts`, `src/labs/practice.ts`, `src/labs/builderReducer.ts`, `src/sim/playerReducer.ts`. Every new pure file in this plan lives under one of those paths so the existing ESLint rule covers it (no change to the `pureLogicFiles` list is needed). Helper files beside a lesson's `logic.ts` (for example `steps.ts`) are allowed as in Level 1, must not import React, and get their own tests.
- **TDD:** for every pure function in this plan, write the failing test first, run it and see it fail for the right reason, implement, run it green, then kill at least 5 mutants per pure file (Phase 1 practice). Hostile input (empty, malformed, boundary, huge, wrong type at runtime) returns a friendly result or throws the documented `RangeError`; nothing else throws.
- **Simulator safety (CLAUDE.md):** the terminal, builder and LAN engine only read and write in-memory objects. They never touch the real network.
- **Real-computer safety (new for Level 2):** "On your own computer" exercises use only safe, read-only commands: `arp -a`, `ipconfig` and `ipconfig /all`, `ifconfig` (macOS `ifconfig en0`), `getmac`, `ip link`, `ip neigh`, `ping` to your own router, and the browser DevTools Network tab. Each exercise's first sentence is "Only do this on your own device and network." No `arp -d`, `arp -s`, no changing a MAC address, no packet capture unless the owner approves Q2, no commands that need administrator rights. `getmac`, `ip link`, `ip neigh` and `ipconfig /all` are not yet in CLAUDE.md's list: they are used only after the owner answers Q1 (Task 1 then adds them to CLAUDE.md, reporting the exact edit).
- **Attack topics:** ARP spoofing, MAC flooding and broadcast storms are explained as risks in theory text only ("why ARP trusts everyone"), with a pointer to "a later level on security". No step-by-step, no tool names, no lab that performs or simulates an attack in this phase.
- **Shared registries are append-only and pre-split (Task 1):** each lesson edits only its own lesson object in `src/content/levels/level2.ts` (`minutes`, `built`, `labIds`), its own loader line under its own anchor comment in `src/content/loaders.ts`, and its own glossary file `src/content/glossary/level2<Name>.ts`. Lessons never edit `src/content/glossary/index.ts`, `src/content/glossary/level2Core.ts`, `curriculum.ts`, any other lesson's folder, or shared code under `src/netcore`, `src/labs`, `src/sim`, `src/pages`. A lesson that finds a shared bug stops and reports it; the controller schedules the fix on the phase branch.
- **Glossary ownership:** a lesson may `<Term>` only ids that already exist on its base commit (Level 1 files, `level2Core.ts`) or ids it adds in its own file. Any term two lessons need goes into `level2Core.ts` (Task 1, or a controller fix commit), never into two lesson files.
- Accessibility as Phase 1: keyboard operable, captions in `role="status"`, reduced motion honoured, light and dark themes, no horizontal scroll at 320px, axe clean (`toHaveNoViolations`).
- Files under 300 lines (ESLint `max-lines`, blanks and comments excluded): `src/netcore/terminal.ts` (166), `src/labs/practice.ts` (288 total) and `src/labs/builderReducer.ts` (302 total) are close, so the tasks below say where to split.
- Commits: conventional, with the session's `Co-Authored-By` trailer, only after the owner confirms local commits are wanted (Phase 1 ruling: yes). Never push. `git add` explicit paths only.
- Never edit the spec. This plan changes three exact strings promised by the Phase 1 plan (Task 11 lists them); that is a recorded correction, not a silent edit.

## Review Focus

Behaviours most likely to bite, built from what Phase 1 reviewers actually caught in Level 1 (ledger lines for Tasks 16 to 21). Each has pinning tests in the owning tasks, tagged RF1 to RF10.

1. **RF1: Lab goals that pass without the learner doing the thing.** Level 1 goals passed with duplicate IPs (no cables), a direct PC-to-PC cable, or the right devices elsewhere on the canvas. Level 2 adds state-based goals (MAC tables, ARP caches): every goal names the lab's own devices (PC1, PC2 by name), tests the combined intent ("Switch1 learned PC2 on the port of PC2's cable", not "the table has three rows"), never passes at mount, goes false again when the state ages out or the cable moves, and uses `canPing` (never raw `ping(...).ok`). Every lab test file has a duplicate-IP case, a direct-cable case, a distraction case, an expired-state case and a moved-cable case. (Tasks 12, 16, 17)
2. **RF2: Quiz keys and counts.** Phase 1 shipped a quiz explanation saying "two of them" when it was all three, and keys that could move without a failing test. Each lesson's `quiz.test.ts` pins every right option's TEXT and position, spreads positions, 3 or 4 distinct options, a phrase per wrong option in the explanation, and sentence length. Every count claim ("all three", "two of them") is recounted. (Tasks 13 to 18)
3. **RF3: Glossary completeness.** A lesson dropped a term from `lesson.glossary` and nothing failed. Each lesson has a `glossaryGuard.test.ts` (copy of `level1/packet-vs-circuit/glossaryGuard.test.ts`): every `<Term>` id listed, every listed id exists and is used, no duplicates, wrapped `<Term` tags counted. The cross-lesson integration test (Task 1) rejects duplicate keys across all `glossary/level*.ts` files. (Tasks 1, 13 to 18)
4. **RF4: Real-computer claims checked against the exact command.** "`ifconfig en0` also shows lo0" was false in Level 1. Every "you will see" line is checked against the exact command and OS shown; sample output is believable; OS differences are stated (macOS `arp -a` drops leading zeros: `0:0:5e:0:53:1`; Windows `arp -a` also lists `static` broadcast and multicast rows; modern Linux may not have `arp` installed, so `ip neigh` is given too); no `localhost`; the safety line comes first; randomised ("private") Wi-Fi MAC addresses are explained where a learner will meet them. (Tasks 13 to 18)
5. **RF5: Accuracy traps named per lesson.** Each lesson task lists its traps; the implementer audits each against a primary source (RFC, IEEE standard, vendor documentation) and records the source in the report; the reviewer recomputes every number. Simplifications are labelled ("in this simulation", "for now"), never left false. (Tasks 13 to 18)
6. **RF6: Internal consistency.** Level 1 reviewers found the recap contradicting a section, a status line counting the switch as a device, and absolute claims ("a cut cable never disconnects a country"). Captions, try-it verdicts, lab text, myths and recap agree with the sections and with `logic.ts`; no absolutes without a qualifier; the lab text matches what the shared component really does (PracticeLab shows the worked answer after one wrong try). (Tasks 13 to 18)
7. **RF7: Tests that encode "nothing after Level 1 is built".** Phase 1 tests use `l2-ethernet-and-mac-addresses` as a "Lesson not found" fixture, assert "Levels 2 to 7 are Coming soon", and assert lesson 1.6 ends with "Back to the course map". All of these break the moment the first Level 2 lesson is built. Task 1 future-proofs them before any lesson starts; no new test may hard-code a sibling lesson as unbuilt. (Task 1)
8. **RF8: Hostile input and loops in the new engine.** Malformed MACs (`00:00:5e:00:53`, mixed separators, non-hex, 1-digit groups in hyphen form), bit strings with other characters, empty arrays, huge inputs, unknown device ids, a switch loop (three switches in a triangle) and a frame to yourself: friendly result or documented `RangeError`; the frame engine always terminates and flags a loop. (Tasks 2 to 4, 7 to 11)
9. **RF9: Terminal fidelity.** Every new command's output matches the real tool on the OS it imitates (Windows: `arp -a`, `ipconfig /all`, `getmac`; Unix = Linux: `arp -a` from net-tools, `ip link`, `ip neigh` from iproute2, `ifconfig` from net-tools), with the differences written as code comments. Lesson prose never contradicts the simulator. (Task 11)
10. **RF10: Phone width.** At 320px: no horizontal scroll, SVG text at least 12 px effective (use the compact vertical layout from `useCompactLayout()` and `minSvgFontSize` from Task 6), tables stack into cards, long MAC addresses and bit strings wrap at separators, not mid-group. (Tasks 6, 12 to 18)

---

## File Structure (new and changed)

```
src/netcore/mac.ts             MAC parse/format/classify, documentation MACs (Task 2)
src/netcore/frames.ts          Ethernet frame, ARP and ICMP payload types, type/length field (Task 2)
src/netcore/encapsulation.ts   header sizes, padding, MTU, overhead (Task 3)
src/netcore/checksum.ts        parity, Internet checksum, CRC (bits), CRC-8, CRC-32 (Task 4)
src/netcore/network.ts         Device.mac, Link.aPort/bPort, portsOf (Task 7)
src/netcore/switching.ts       learning switch: learn, forward, flood, filter, age (Task 8)
src/netcore/arp.ts             ARP cache, request/reply, RFC 826 receive rules (Task 9)
src/netcore/lan.ts             LAN engine: sendFrame, lanPing, advanceClock, reconcileLan (Task 10)
src/netcore/terminal*.ts       arp -a, ipconfig /all, getmac, ip link, ip neigh; ping via lan (Task 11)
src/labs/practice.ts           Problem.answerText (bits, hex) (Task 5)
src/labs/PracticeLab.tsx       text answers (Task 5)
src/labs/builderReducer.ts     MACs and switch ports on add/connect, placement for 8 devices (Task 7)
src/labs/LanInspector.tsx      MAC tables, ARP caches, clock buttons (Task 12)
src/labs/BuilderLab.tsx, TerminalLab.tsx, labTasks.ts   LAN state wiring (Task 12)
src/sim/svgScale.ts            minSvgFontSize helper (Task 6)
src/content/glossary/level2*.ts      core + one file per lesson (Task 1, lessons)
src/content/lessons/level2/<folder>/  six lessons (Tasks 13 to 18)
src/content/lessons.integration.test.ts  replaces level1.integration.test.ts (Task 1)
src/test/curriculumTestKit.ts  firstUnbuiltLesson, builtLessons helpers (Task 1)
```

---

### Task 1: Phase 2 pre-flight (future-proof tests, Level 2 registries, core glossary)

**Files:**
- Create: `src/test/curriculumTestKit.ts`, `src/content/glossary/level2Core.ts`, empty-object files `src/content/glossary/{level2OsiTcpIp,level2Encapsulation,level2Ethernet,level2Switches,level2Arp,level2ErrorDetection}.ts`, `src/content/lessons.integration.test.ts` (from `level1.integration.test.ts`, which is deleted by `git mv`)
- Modify: `src/content/glossary/index.ts` (spread the seven new files once, now), `src/content/loaders.ts` (six anchor comments), `src/content/curriculum.test.ts`, `src/content/loaders.test.ts`, `src/pages/LessonPage.rf4.test.tsx`, `src/routes.test.tsx`, `src/pages/CourseMap.test.tsx`, `src/pages/Landing.test.tsx`, `src/pages/Profile.test.tsx`, `src/content/lessons/level1/packet-vs-circuit/index.test.tsx`, `.claude/skills/netsteps-coding/SKILL.md` and `.claude/skills/netsteps-lesson-writing/SKILL.md` (Level 2 paths and rules), `CLAUDE.md` (Layout line `lessons/level1/<slug>/` becomes `lessons/level<N>/<slug>/`; safe-command list per Q1; report the exact edit)

**Interfaces:**
- Produces: `firstUnbuiltLesson(levels?: LevelMeta[]): { levelId: LevelId; lesson: LessonMeta } | undefined` (first lesson in course order with `built: false`; default the real `curriculum`); `builtLessonIds(levels?: LevelMeta[]): LessonId[]`.
- Produces: `glossary` now spreads `level2Core`, then the six lesson files (each `export const level2<Name>: Glossary = {}` with a `// <lesson-id>: add this lesson's terms here` comment).
- Produces in `loaders.ts`, after the Level 1 entries, six anchors separated by a blank line (Prettier keeps single blank lines), in course order: `// l2-osi-tcpip`, `// l2-encapsulation`, `// l2-ethernet-and-mac-addresses`, `// l2-switches`, `// l2-arp`, `// l2-error-detection`. A lesson adds its one line directly under its own anchor, so parallel merges touch separate hunks.
- Core glossary ids (`level2Core.ts`; definitions written with the lesson-writing skill, one or two short sentences, no undefined jargon): `osi-model`, `tcp-ip-model`, `layer`, `encapsulation`, `pdu`, `frame`, `segment`, `datagram`, `mac-address`, `unicast`, `broadcast`, `multicast`, `tcp`, `udp`, `http`, `arp`, `fcs`, `crc`, `checksum`, `collision`, `full-duplex`, `half-duplex`, `hexadecimal`, `octet`. Existing ids lessons must reuse rather than redefine: `header`, `payload`, `ethernet`, `switch`, `protocol`, `network-adapter`, `bit`, `byte`, `packet`, `ip-address`, `subnet`, `subnet-mask`, `host`, `router`, `ping`, `default-gateway`, `wi-fi`, `access-point`, `hop`, `store-and-forward`, `loopback-address`.

- [ ] **Step 1: Write the failing tests first.**
  - `curriculumTestKit` tests: with the real curriculum today `firstUnbuiltLesson()` is `l2-osi-tcpip` in `level-2`; with a fixture where every lesson is built it returns `undefined`; `builtLessonIds()` equals the six Level 1 ids today.
  - `curriculum.test.ts`: replace "built lessons exist only in Level 1" and "are exactly the six Level 1 lessons" with: "all six Level 1 lessons are built, in order"; "built lessons exist only in Levels 1 and 2"; built ids equal registered loader ids (kept). The exact-twelve assertion is added in Task 19, not now (Phase 1 did the same with exactly-six).
  - RF4 and route tests (`LessonPage.rf4.test.tsx`, `routes.test.tsx`): the "exists but is unbuilt" case uses `firstUnbuiltLesson()` (and asserts it is defined and `built === false`); the "right lesson, wrong level" case uses that lesson under `level-1`. `loaders.test.ts`: `loadLesson(firstUnbuiltLesson()!.lesson.id)` is `undefined` (write it without `!`: guard and fail with a message). `CourseMap.test.tsx`, `Landing.test.tsx`, `Profile.test.tsx`: assertions about "Levels 2 to 7 Coming soon" with the REAL curriculum become "every level with no built lesson says Coming soon" computed from the curriculum; fixture-based tests keep `nothingBuilt`. `packet-vs-circuit/index.test.tsx` "ends with a link back to the course map, because it is the last built lesson" becomes: the link is "Next: <title of the next built lesson in course order>" when one exists, else "Back to the course map" (compute from the curriculum).
  - `lessons.integration.test.ts`: same checks as `level1.integration.test.ts`, but over every built lesson of every level, scanning `src/content/lessons/**`, and reading every `src/content/glossary/level*.ts` file for duplicate keys (the set of keys still equals `Object.keys(glossary)`); plus: no lesson folder exists for an unbuilt lesson id; every built lesson's folder is `lessons/level<N>/` for its own level number.
  - Glossary test: every core id above exists in `glossary` with a non-empty term and definition; the six lesson files are empty objects today.
- [ ] **Step 2: Run** `pnpm test src/test src/content src/pages src/routes.test.tsx` → the new kit tests FAIL (module missing); rewritten tests still pass against today's curriculum (they must not depend on which lessons are built). Prove it: temporarily set `l2-osi-tcpip` `built: true` with a stub loader in a scratch copy (not committed) and see that only the loader/built agreement test fails.
- [ ] **Step 3: Implement** the kit, registries and core glossary; update both skills: "Add a lesson" uses `src/content/lessons/level<N>/<folder>/`, the per-lesson glossary file, the loader anchor, `levels/level<N>.ts`; add the Level 2 review rules from the Review Focus (RF1 state-based goals, RF4 OS differences, RF7 no sibling fixtures); add to the writing checklist: "never claim a CRC detects all odd-numbered errors unless its generator has (x + 1) as a factor", "say which OS each sample output comes from".
- [ ] **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `chore: prepare registries and tests for level 2`.

### Task 2: MAC addresses and the Ethernet frame model

**Files:**
- Create: `src/netcore/mac.ts`, `src/netcore/frames.ts`
- Test: `src/netcore/mac.test.ts`, `src/netcore/mac.hostile.test.ts`, `src/netcore/frames.test.ts`

**Interfaces (all pure; canonical MAC form is lowercase, colon-separated, two digits per group, e.g. `00:00:5e:00:53:01`):**
- `parseMac(s: string): string | null`: accepts (a) six colon-separated groups of 1 or 2 hex digits (macOS prints `0:0:5e:0:53:1`), (b) six hyphen-separated groups of exactly 2 hex digits (Windows), (c) three dot-separated groups of exactly 4 hex digits (Cisco `0000.5e00.5301`); any case; returns the canonical form. `null` for mixed separators, wrong group count, non-hex, whitespace anywhere, length over 17, non-string.
- `formatMac(mac: string, style: 'windows' | 'windows-arp' | 'unix' | 'macos' | 'cisco'): string`: `windows` → `00-00-5E-00-53-01` (getmac, ipconfig /all), `windows-arp` → `00-00-5e-00-53-01` (Windows `arp -a`), `unix` → `00:00:5e:00:53:01`, `macos` → `0:0:5e:0:53:1` (leading zeros dropped per group), `cisco` → `0000.5e00.5301`. Throws `RangeError` if `parseMac(mac)` is `null` or the style is unknown at runtime.
- `BROADCAST_MAC = 'ff:ff:ff:ff:ff:ff'`, `ZERO_MAC = '00:00:00:00:00:00'`; `isBroadcast(mac)`, `isMulticast(mac)` (least-significant bit of the first octet, the I/G bit, is 1; broadcast counts as multicast), `isLocallyAdministered(mac)` (second-least-significant bit of the first octet, the U/L bit, is 1), `ouiOf(mac): string` (first three octets, canonical, e.g. `00:00:5e`), `macToBits(mac): string` (48 characters). All five accept anything `parseMac` accepts and throw `RangeError` otherwise.
- `macForIndex(n: number): string`: the documentation MAC addresses of RFC 7042 §2.1.2 (`00-00-5E-00-53-00` to `00-00-5E-00-53-FF`, reserved for documentation, so the course never shows a real vendor's address): `n` 1 to 255 → `00:00:5e:00:53:<n as two hex digits>`; `RangeError` for 0, 256, fractions, NaN, non-numbers.
- `frames.ts`: `ETHERTYPE = { ipv4: 0x0800, arp: 0x0806, vlanTag: 0x8100, ipv6: 0x86dd } as const`; `type ArpPayload = { kind: 'arp'; op: 'request' | 'reply'; senderMac: string; senderIp: string; targetMac: string; targetIp: string }`; `type EchoPayload = { kind: 'icmp-echo'; op: 'request' | 'reply'; srcIp: string; dstIp: string; seq: number }`; `type EthernetFrame = { dst: string; src: string; etherType: number; payload: ArpPayload | EchoPayload }`; `ethernetFrame(dst, src, etherType, payload): EthernetFrame` (canonicalises both MACs; `RangeError` for an unparseable MAC, a multicast source, or an `etherType` that is not an integer 0x0600 to 0xffff); `describeTypeField(value: number): { kind: 'length'; bytes: number } | { kind: 'ethertype'; name: string } | { kind: 'undefined-range' }` (0 to 1500 → length, the IEEE 802.3 length field; 1501 to 1535 → `undefined-range`; 1536 (0x0600) and up → EtherType with names `IPv4`, `ARP`, `802.1Q VLAN tag`, `IPv6`, else `unknown`; `RangeError` for negatives, fractions, above 0xffff).

- [ ] **Step 1: Write failing tests (RF8 included).** `parseMac('00-00-5E-00-53-01') === '00:00:5e:00:53:01'`; `parseMac('0:0:5e:0:53:1') === '00:00:5e:00:53:01'`; `parseMac('0000.5e00.5301') === '00:00:5e:00:53:01'`; `parseMac('FF:FF:FF:FF:FF:FF') === BROADCAST_MAC`; null for `'00:00:5e:00:53'`, `'00:00:5e:00:53:01:02'`, `'0-0-5e-0-53-1'`, `'00-00-5e:00-53-01'`, `' 00:00:5e:00:53:01'`, `'gg:00:5e:00:53:01'`, `'000:00:5e:00:53:01'`, `''`, `'0000.5e00.530'`, a 10,000-character string, `undefined as unknown as string`. `formatMac('00:00:5e:00:53:01', 'windows') === '00-00-5E-00-53-01'`, `'windows-arp'` → `'00-00-5e-00-53-01'`, `'macos'` → `'0:0:5e:0:53:1'`, `'cisco'` → `'0000.5e00.5301'`; `formatMac('ff:ff:ff:ff:ff:ff', 'macos') === 'ff:ff:ff:ff:ff:ff'`. `isMulticast('01:00:5e:00:00:fb') === true` (an IPv4 multicast MAC), `isMulticast('33:33:00:00:00:01') === true` (IPv6 multicast), `isMulticast('00:00:5e:00:53:01') === false`, `isBroadcast(BROADCAST_MAC) && isMulticast(BROADCAST_MAC)`; `isLocallyAdministered('02:00:00:00:00:01') === true`, `isLocallyAdministered('da:a1:19:00:00:01') === true` (0xda = 11011010), `isLocallyAdministered('00:00:5e:00:53:01') === false`; `ouiOf('00-00-5E-00-53-01') === '00:00:5e'`; `macToBits('00:00:5e:00:53:01') === '000000000000000001011110000000000101001100000001'`; `macForIndex(1) === '00:00:5e:00:53:01'`, `macForIndex(10) === '00:00:5e:00:53:0a'`, `macForIndex(255) === '00:00:5e:00:53:ff'`, `0`, `256`, `1.5`, `NaN` throw `RangeError`. `describeTypeField(0x0800)` → IPv4; `0x0806` → ARP; `0x86dd` → IPv6; `46` → length 46; `1500` → length 1500; `1501` and `1535` → `undefined-range`; `1536` → ethertype `unknown`; `-1`, `0x10000`, `2.5` throw. `ethernetFrame` with source `01:00:5e:00:00:fb` throws (a multicast source is invalid); with `etherType` 1500 throws.
- [ ] **Step 2: Run** `pnpm test src/netcore/mac src/netcore/frames` → FAIL (modules missing).
- [ ] **Step 3: Implement.** No regex with the `m` flag; ASCII hex only (`[0-9a-fA-F]`, not `\d` or Unicode classes); reject long input before matching.
- [ ] **Step 4: Run** `pnpm check` → PASS; at least 5 mutants killed per file. **Step 5: Commit** `feat: mac addresses and ethernet frame model`.

### Task 3: Encapsulation model

**Files:**
- Create: `src/netcore/encapsulation.ts`
- Test: `src/netcore/encapsulation.test.ts`

**Interfaces:**
- `type TransportKind = 'tcp' | 'udp'`; `HEADER_BYTES = { tcp: 20, udp: 8, ipv4: 20, ethernetHeader: 14, ethernetFcs: 4 } as const` (TCP and IPv4 without options); `ETHERNET_MTU = 1500`; `MIN_ETHERNET_PAYLOAD = 46`; `PREAMBLE_SFD_BYTES = 8`; `INTERFRAME_GAP_BYTES = 12`.
- `type LayerSize = { layer: 'application' | 'transport' | 'internet' | 'link'; pdu: 'data' | 'segment' | 'datagram' | 'packet' | 'frame'; headerBytes: number; trailerBytes: number; paddingBytes: number; totalBytes: number }`.
- `encapsulate(appBytes: number, transport: TransportKind): LayerSize[]`: top-down `[application, transport, internet, link]`; transport PDU is `segment` for TCP and `datagram` for UDP; the IP packet is padded to 46 bytes inside the frame when shorter (padding counted at the link layer); frame `totalBytes` = 14 + max(packet, 46) + 4 (preamble, SFD and gap are NOT part of the frame). `RangeError` when `appBytes` is negative, not an integer or not finite, when the IP packet would exceed 1500 (TCP above 1460, UDP above 1472: one frame, no fragmentation in this model), or for an unknown transport at runtime.
- `maxAppBytes(transport): number` (1460 / 1472); `overheadPercent(appBytes, transport): number` = (frame − appBytes) ÷ frame × 100 (padding counts as overhead); `wireBytes(appBytes, transport): number` = frame + 8 + 12.

- [ ] **Step 1: Write failing tests (numbers recomputed by hand).** `encapsulate(100, 'tcp')` totals `[100, 120, 140, 158]`, padding 0, link header 14, trailer 4; `encapsulate(1460, 'tcp')` link total 1518; `encapsulate(1461, 'tcp')` throws `RangeError`; `encapsulate(1472, 'udp')` totals `[1472, 1480, 1500, 1518]`; `encapsulate(1473, 'udp')` throws; `encapsulate(1, 'udp')` totals `[1, 9, 29, 64]` with link padding 17; `encapsulate(18, 'udp')` packet 46, padding 0, frame 64; `encapsulate(17, 'udp')` padding 1, frame 64; `encapsulate(0, 'tcp')` totals `[0, 20, 40, 64]`, padding 6; transport PDU names `segment` / `datagram`, link `frame`, internet `packet`. `overheadPercent(1460, 'tcp')` ≈ 3.8208 (58 ÷ 1518), `overheadPercent(100, 'tcp')` ≈ 36.7089 (58 ÷ 158), `overheadPercent(0, 'tcp') === 100`; `wireBytes(1460, 'tcp') === 1538` and 1460 ÷ 1538 ≈ 94.93 % (pin the ratio to 2 decimals). `-1`, `1.5`, `NaN`, `Infinity` and `'icmp' as TransportKind` throw `RangeError`.
- [ ] **Step 2: Run** `pnpm test src/netcore/encapsulation.test.ts` → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `feat: encapsulation size model`.

### Task 4: Error-detection maths (parity, Internet checksum, CRC)

**Files:**
- Create: `src/netcore/checksum.ts`
- Test: `src/netcore/checksum.parity.test.ts`, `src/netcore/checksum.internet.test.ts`, `src/netcore/checksum.crc.test.ts`

**Interfaces (bit strings are `string` of `0`/`1`, most significant bit first; bytes are `readonly number[]` of integers 0 to 255; any other character, empty generator, or byte out of range throws `RangeError`; bit strings longer than 4096 throw `RangeError`):**
- `parityBit(bits: string, kind: 'even' | 'odd'): 0 | 1`; `checkParity(bitsWithParity: string, kind): boolean` (true when the count of 1s, parity bit included, is even for `even`, odd for `odd`); `flipBit(bits: string, index: number): string` (`RangeError` outside 0 to length − 1 or non-integer); `hammingDistance(a: string, b: string): number` (`RangeError` for unequal lengths).
- `internetChecksum(bytes: readonly number[]): number`: RFC 1071: 16-bit words big-endian, odd length padded with a zero byte, one's-complement sum with end-around carry, then complemented; result 0 to 0xffff.
- `crcRemainder(data: string, generator: string): string` (mod-2 long division of `data` followed by `generator.length − 1` zeros; generator must start with `1` and be at least 2 bits); `crcCodeword(data, generator): string` (data + remainder); `crcCheck(codeword, generator): boolean` (remainder of the codeword itself is all zeros); `crcDivisionSteps(data, generator): { at: number; after: string }[]` (one entry per XOR, `at` = index where the generator was applied, `after` = the working bits after that XOR; used by the sim).
- `crc8(bytes): number` (poly 0x07, init 0x00, no reflection, xorout 0x00: CRC-8/SMBUS); `crc32(bytes): number` (IEEE 802.3, reflected 0xEDB88320, init and xorout 0xFFFFFFFF; the Ethernet FCS algorithm).

- [ ] **Step 1: Write failing tests (all values recomputed by hand and by a throwaway script in the scratchpad).**
  - Parity: `'1011001'` has four 1s → `parityBit(…, 'even') === 0`, `'odd'` → 1; `'1110000'` has three 1s → even bit 1; `checkParity('10110010', 'even') === true`; flipping one bit (`flipBit('10110010', 3)`) → `false`; flipping two bits (indexes 0 and 1 → `'01110010'`) → `true` (missed: parity only catches an odd number of flips); `parityBit('', 'even') === 0`; `'10a1'` throws.
  - Internet checksum: RFC 1071 §3 example bytes `00 01 f2 03 f4 f5 f6 f7` → `0x220d`; the IPv4 header `45 00 00 73 00 00 40 00 40 11 00 00 c0 a8 00 01 c0 a8 00 c7` (checksum field zero) → `0xb861`; the same header with `b8 61` written in → `internetChecksum === 0` (a valid header sums to zero); odd length `[0x01]` → `0xfeff`; `[]` → `0xffff`; `[0x48, 0x69]` ("Hi") → `0xb796`; swapping two words gives the same checksum (`[0x00,0x01,0xf2,0x03]` and `[0xf2,0x03,0x00,0x01]` both `0x0dfb`: the weakness the lesson teaches); `[256]`, `[-1]`, `[1.5]` throw.
  - CRC: `crcRemainder('11010011101100', '1011') === '100'` (9 XOR steps at indexes `0,1,2,3,7,8,9,10,11`); `crcRemainder('1001', '1011') === '110'` (XOR at 0 and 2); `crcRemainder('1101011111', '10011') === '0010'`; `crcRemainder('11010110', '1011') === '111'`; `crcCodeword('11010011101100', '1011') === '11010011101100100'` and `crcCheck` of it is true; flipping index 3 gives remainder `'101'` → `crcCheck` false; flipping indexes 0 and 7 → remainder `'000'`, NOT detected (x⁷ + 1 is a multiple of x³ + x + 1, so two errors 7 apart slip through); flipping indexes 0 and 6 → `'111'`, detected; an exhaustive test: every burst of length 1 to 3 anywhere in that 17-bit codeword is detected; the burst `1011` at index 2 (flip 2, 4, 5: three flipped bits) is NOT detected (so this generator does not catch every odd number of errors: it has no (x + 1) factor). Generator `'0101'`, `'1'`, `''` and data `'102'` throw.
  - CRC-8: `crc8(ascii('123456789')) === 0xf4`, `crc8([]) === 0`, `crc8([0x01]) === 0x07`. CRC-32: `crc32(ascii('123456789')) === 0xcbf43926`, `crc32([]) === 0`, `crc32(ascii('The quick brown fox jumps over the lazy dog')) === 0x414fa339`.
- [ ] **Step 2: Run** the three test files → FAIL. **Step 3: Implement** (CRC-32 bitwise loop with `>>> 0`, no lookup table needed). **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `feat: parity, checksum and crc maths`.

### Task 5: Practice answers that are bit strings or hex

**Files:**
- Modify: `src/labs/practice.ts` (if it passes the 300-line cap, move `parseAnswer`/`checkAnswer`/`isValidProblem` into `src/labs/practiceAnswer.ts` and add that path to `pureLogicFiles` in `eslint.config.js` and to CLAUDE.md's pure-logic list, reporting both edits), `src/labs/PracticeLab.tsx`
- Test: `src/labs/practice.text.test.ts`, `src/labs/PracticeLab.text.test.tsx`

**Interfaces:**
- `Problem` gains optional `answerText?: { value: string; format: 'bits' | 'hex' }` (`value` is lowercase, no separators, no `0x`). When present, `answer` still holds the same number (`parseInt(value, 2 or 16)`) for compatibility, `tolerance` is 0, and `checkAnswer` uses the text rules: **bits**: remove all whitespace; must match `^[01]{1,64}$`, else "invalid" with "Type only 0s and 1s."; correct only when equal to `value` (length counts: `0100` is wrong for `100`). **hex**: remove whitespace, `-` and `:`, and one leading `0x`/`0X`; must match `^[0-9a-fA-F]{1,32}$`, else "invalid" with "Type hex digits 0 to 9 and A to F."; correct when the lowercase result equals `value`.
- `isValidProblem` accepts a well-formed `answerText` and rejects a malformed one (wrong format name, value with other characters, `answer` that disagrees).
- `PracticeLab`: text problems render the input with `inputMode="text"`, `autoComplete="off"`, `spellCheck={false}` and a one-line hint ("Type the bits, for example 1011." / "Type hex digits, for example 5E."); numeric problems unchanged.

- [ ] **Step 1: Write failing tests.** Bits value `'100'`: correct `'100'`, `' 1 0 0 '`; wrong `'0100'`, `'10'`; invalid `''`, `'1002'`, `'abc'`. Hex value `'5e'`: correct `'5e'`, `'5E'`, `'0x5E'`, `' 5e '`; wrong `'05e'`, `'5f'`; invalid `'g1'`, `'0x'`. Hex value `'00005e005301'` accepts `'00-00-5E-00-53-01'` and `'00:00:5e:00:53:01'`. Numeric problems behave exactly as before (all existing practice tests unchanged). Component: a text problem shows the hint, accepts `0x5E`, marks `'05e'` wrong and shows the explanation, and `onDone` still fires once after the count; axe clean.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm check` → PASS; view a bits problem and a hex problem at 1100 and 320 in both themes. **Step 5: Commit** `feat: bit-string and hex answers in practice problems`.

### Task 6: Simulation text that stays readable on phones

**Files:**
- Create: `src/sim/svgScale.ts`
- Modify: `.claude/skills/netsteps-coding/SKILL.md` (the "SVG text" gotcha points to the helper)
- Test: `src/sim/svgScale.test.ts`

**Interfaces:**
- `PHONE_CONTENT_WIDTH_PX = 288` (320px screen minus the 16px gutters); `minSvgFontSize(minPx: number, viewBoxWidth: number, renderedWidthPx = PHONE_CONTENT_WIDTH_PX): number` = `minPx × viewBoxWidth ÷ renderedWidthPx` (the font size, in viewBox units, that renders at least `minPx` CSS pixels); `RangeError` for any argument that is not finite or not above 0.

- [ ] **Step 1: Write failing tests.** `minSvgFontSize(12, 380)` ≈ 15.8333; `minSvgFontSize(12, 288)` = 12; `minSvgFontSize(12, 600, 1100)` ≈ 6.5455; `0`, `-1`, `NaN`, `Infinity` in any position throw `RangeError`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** Rule for every Level 2 sim and try-it drawing (written into the skill): below 30rem draw the compact vertical layout (`useCompactLayout()`), and every `<text>` in it uses at least `minSvgFontSize(12, viewBoxWidth)`; each lesson's `sim.test.tsx` renders the compact layout (stub `matchMedia` to match) and asserts every `font-size` attribute is at least that value. Do not change Level 1 lessons in this phase (recorded as a follow-up for the final review).
- [ ] **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `feat: helper for readable simulation text on phones`.

### Task 7: MAC addresses and switch ports in the network model and builder

**Files:**
- Modify: `src/netcore/network.ts`, `src/netcore/network.fixtures.ts` (fixtures gain MACs and ports), `src/labs/builderReducer.ts` (split `nextFreePosition`/slots into `src/labs/builderPlacement.ts` and add that path to `pureLogicFiles` + CLAUDE.md list if the cap requires; report it), `src/labs/DevicePanel.tsx` (read-only "MAC address" line), `src/labs/BuilderCanvas.tsx` (small port number at the switch end of each cable)
- Test: `src/netcore/network.ports.test.ts`, `src/labs/builderReducer.mac.test.ts`, extend `src/labs/builderReducer.layout.test.ts`

**Interfaces:**
- `Device` gains `mac?: string`. `Link` gains `aPort?: number; bPort?: number` (a port number is meaningful only on a switch end).
- `portsOf(net: Network, switchId: string): { port: number; linkId: string; neighborId: string }[]` sorted by port. Rules: for each link touching the switch in link order, an explicit port (positive integer, not already taken on this switch) is kept; links with a missing, invalid or duplicate port then take the lowest free positive integer, in link order. Self-links and links to unknown devices are skipped (as in `ping`). Unknown or non-switch id → `[]`.
- `builderReducer`: `addDevice` gives a `pc` or `server` `mac: macForIndex(k)` with `k` the lowest index 1 to 255 not used by any device's parsed MAC (switches get none); `connect` sets the switch end's port to the lowest free port 1 to 8 (`aPort` if `a` is the switch, `bPort` if `b` is; both when switch-to-switch); `disconnect` frees it; `normalizeNetwork` canonicalises valid MACs, keeps the first device with a given MAC, and gives missing, invalid or duplicate MACs on pcs/servers the next free index; it also fills missing switch-end ports the same way `portsOf` would, so drawn ports equal engine ports.
- Placement: with the existing cabling scheme of `builderReducer.layout.test.ts`, 7 and 8 devices also start with zero cables passing behind a third device (Phase 1 measured 2 and 4 blocked cables). Up to 8 is the promise; say so in the code comment.

- [ ] **Step 1: Write failing tests (RF8).** `portsOf`: links L1 (no port), L2 (`bPort: 3`), L3 (no port) on `sw1` → L1 port 1, L2 port 3, L3 port 2; two links both claiming port 2 → first keeps 2, second gets the lowest free; port 0, 9.5 and −1 are treated as missing; a switch-to-switch link gets a port on each switch; unknown id `[]`. Builder: adding PC, PC, Switch, Server → MACs `…:01`, `…:02`, none, `…:03`; removing PC1 then adding a PC reuses `…:01`; connecting three PCs to Switch1 gives ports 1, 2, 3; disconnecting the port-2 cable and connecting a new PC gives port 2; `normalizeNetwork` on two devices with the same MAC keeps the first and renumbers the second; an uppercase hyphen MAC is canonicalised. Existing tests that compare whole device or link objects are updated to include `mac` / ports (never loosened to partial matches). Layout: 7 and 8 devices → 0 blocked cables. DevicePanel shows "MAC address 00-00-5E-00-53-01" (Windows style, read-only, not an input). Canvas shows the port number next to the switch end of each cable and the device's accessible label includes "port 2" for a cabled PC.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** `ping` ignores `mac` and ports (Level 1 behaviour unchanged; all existing network tests stay green).
- [ ] **Step 4: Run** `pnpm check` → PASS; look at the builder with 8 devices at 1100 and 320 in both themes. **Step 5: Commit** `feat: mac addresses and switch ports in the network model`.

### Task 8: Learning switch

**Files:**
- Create: `src/netcore/switching.ts`
- Test: `src/netcore/switching.test.ts`, `src/netcore/switching.hostile.test.ts`

**Interfaces:**
- `MAC_AGING_SECONDS = 300` (IEEE 802.1D's recommended default ageing time; also the common vendor default); `type MacTableEntry = { mac: string; port: number; learnedAt: number }`; `type MacTable = readonly MacTableEntry[]` (sorted by port, then MAC); `type SwitchDecision = { action: 'forward' | 'flood' | 'filter'; ports: number[] }`.
- `ageMacTable(table, now, agingSeconds = MAC_AGING_SECONDS): MacTable` (keeps an entry while `now − learnedAt < agingSeconds`); `lookupPort(table, mac, now, agingSeconds?): number | null`; `flushPort(table, port): MacTable` (link went down).
- `switchFrame(input: { table: MacTable; src: string; dst: string; inPort: number; ports: readonly number[]; now: number; agingSeconds?: number }): { table: MacTable; decision: SwitchDecision; learned: 'new' | 'moved' | 'refreshed' | 'not-learned' }`. Order: age the table; learn the SOURCE (a multicast or broadcast source is never learned → `not-learned`); then decide on the DESTINATION: broadcast or multicast → flood to every port except `inPort`; known unicast on another port → forward to that port; known unicast on `inPort` → filter (`ports: []`); unknown unicast → flood except `inPort`. `RangeError` when `inPort` is not in `ports`, `ports` has duplicates or non-positive-integers, `now` is negative or not finite, `agingSeconds` ≤ 0, or a MAC does not parse. Never mutates its input.

- [ ] **Step 1: Write failing tests (one scenario, step by step, with A = `…:01`, B = `…:02`, C = `…:03`, E = `…:05`, ports `[1, 2, 3, 4]`).** t=0, A→B in port 1 on an empty table → table `[{A,1,0}]`, flood `[2,3,4]`, `new`. t=5, B→A in port 2 → table `[{A,1,0},{B,2,5}]`, forward `[1]`. t=10, A→B in port 1 → forward `[2]`, A refreshed to `learnedAt 10`, `refreshed`. t=12, C→broadcast in port 3 → flood `[1,2,4]`, C learned on 3. t=13, E→A in port 1 → filter `[]`, E learned on 1. t=20, A arrives on port 4 → `moved`, A now on 4. Destination `01:00:5e:00:00:fb` floods. Aging: entry learned at 0 → `lookupPort` at 299 gives its port, at 300 gives `null`; `ageMacTable` at 300 removes it; a frame at t=300 from a forgotten source re-learns it as `new`. `flushPort(table, 2)` removes only port-2 entries. Hostile: `inPort 5` with ports `[1..4]`, ports `[1,1]`, `now -1`, `now NaN`, `agingSeconds 0`, src `'zz'` all throw `RangeError`; a multicast source is `not-learned` and the frame is still delivered; input table objects are unchanged (frozen fixtures).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `feat: learning switch logic`.

### Task 9: ARP cache and messages

**Files:**
- Create: `src/netcore/arp.ts`
- Test: `src/netcore/arp.test.ts`

**Interfaces:**
- `ARP_CACHE_SECONDS = 60` (a simulation value; real systems differ, see Task 17's traps); `type ArpEntry = { ip: string; mac: string; learnedAt: number }`; `type ArpCache = readonly ArpEntry[]` (sorted by numeric IP).
- `arpLookup(cache, ip, now, ttl = ARP_CACHE_SECONDS): string | null` (fresh while `now − learnedAt < ttl`); `arpExpire(cache, now, ttl?)`; `arpLearn(cache, ip, mac, now): ArpCache` (insert or update).
- `arpRequest(sender: { ip: string; mac: string }, targetIp: string): EthernetFrame` (dst `BROADCAST_MAC`, src sender MAC, EtherType 0x0806, op `request`, target MAC `ZERO_MAC`); `arpReply(responder: { ip; mac }, request: ArpPayload): EthernetFrame` (unicast to `request.senderMac`, op `reply`).
- `receiveArp(host: { ip: string; mac: string }, cache, payload: ArpPayload, now): { cache: ArpCache; reply: EthernetFrame | null }`. RFC 826 rules: (1) if the cache already holds the sender IP, update its MAC and time; (2) if the target IP is the host's own IP, add the sender if step 1 did not, and answer a `request` with a reply; (3) otherwise add nothing and do not reply. A sender IP of `0.0.0.0` (an RFC 5227 probe) is never learned. A gratuitous ARP (sender IP = target IP) only updates existing entries on other hosts.
- `RangeError` for unparseable IPs or MACs, negative or non-finite times.

- [ ] **Step 1: Write failing tests.** Host B (`192.168.1.20`, `…:02`), empty cache, request from A (`192.168.1.10`, `…:01`) for `.20` at t=5 → cache `[{.10, …:01, 5}]`, reply dst `…:01`, src `…:02`, payload sender `.20`/`…:02`, target `.10`/`…:01`. Host C (`.30`) gets the same request → cache unchanged (empty), reply `null`. Host C with an existing entry `{.10, …:99, 0}` → entry updated to `…:01` at 5, no reply. A probe (sender `0.0.0.0`) for `.20` → B replies but learns nothing. Gratuitous ARP from A (`.10` → `.10`) → C with no entry learns nothing; C with an entry updates it. `arpLookup` of an entry learned at 0 with ttl 60: at 59 returns the MAC, at 60 returns `null`. `arpRequest` frame: dst broadcast, target MAC zero, EtherType 0x0806. Hostile inputs throw `RangeError`; frozen inputs are unchanged.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `feat: arp cache and messages`.

### Task 10: LAN engine (frames across switches, ARP, ping)

**Files:**
- Create: `src/netcore/lan.ts` (split into `lanFrames.ts` + `lan.ts` if near the cap), `src/netcore/lan.fixtures.ts`
- Test: `src/netcore/lan.test.ts`, `src/netcore/lan.loops.test.ts`, `src/netcore/lan.agreement.test.ts`

**Interfaces:**
- `type LanState = { now: number; macTables: Readonly<Record<string, MacTable>>; arpCaches: Readonly<Record<string, ArpCache>> }` (keys are device ids; `now` is whole seconds since the lab started); `emptyLanState(): LanState`; `advanceClock(s, seconds): LanState` (whole seconds ≥ 0, else `RangeError`; drops entries that expired).
- `type FrameHop = { device: string; inPort?: number; action: 'sent' | 'flooded' | 'forwarded' | 'filtered' | 'accepted' | 'ignored' | 'loop-dropped'; outPorts?: number[] }`; `type FrameTrace = { frame: EthernetFrame; hops: FrameHop[]; deliveredTo: string[]; loop: boolean }`.
- `sendFrame(net, s, fromId, frame): { state: LanState; trace: FrameTrace }`: an endpoint sends on its first link (link order); a switch runs `switchFrame` with ports from `portsOf` and passes copies out of the chosen ports; an endpoint `accepted` a frame whose destination is its own MAC or broadcast, else `ignored` (multicast is ignored: no group membership in this phase); a pc or server never forwards; devices without a valid MAC are treated as unplugged. **Loop rule:** a switch that already handled this frame drops later copies (`loop-dropped`, `trace.loop = true`); a real network without spanning tree would loop for ever, and the lesson says so. At most 1000 hops per frame.
- `type LanPingOutcome = 'ok' | 'self' | 'bad-target' | 'no-ip-config' | 'no-route' | 'arp-failed' | 'no-reply'`; `lanPing(net, s, fromId, target: string): { state: LanState; outcome: LanPingOutcome; traces: FrameTrace[]; path: string[]; rttMs: number }`. Decision order (each pinned by a test): (a) `target` must pass `parseIPv4` exactly, else `bad-target`; (b) the source must exist, have a valid IP, mask and MAC, else `no-ip-config`; (c) a target in `127.0.0.0/8` or equal to the source's own IP → `self`, no frames; (d) a source with no cable → `no-route`; (e) a target outside the source's subnet (source mask): with no valid gateway in the subnet → `no-route`; with one, the next hop is the gateway (there are no routers in this phase, so this ends in `arp-failed` or `no-reply`); (f) ARP: a fresh cache hit skips it; else one broadcast request is sent, every receiving host applies `receiveArp`, each reply is sent back by `sendFrame`, and the sender learns from each in delivery order (so with duplicate IPs the LAST reply processed wins, as a real cache is overwritten by each reply); no reply → `arp-failed`; (g) an echo request goes to the resolved MAC; a host accepts it only if the destination IP is its own, and answers with an echo reply (resolving the sender by ARP first if its own cache has expired); no answer → `no-reply`; (h) `ok` with `path` = devices the echo request crossed and `rttMs` = links on that path. Each call advances `now` by 1 second at the end. Never throws for any input.
- `reconcileLan(net, s): LanState`: removes tables and caches of devices that no longer exist or are no longer switches/hosts, removes MAC-table entries whose port has no cable now (a link going down flushes the port, as real switches do), keeps ARP entries (hosts keep them until they expire); returns the SAME object when nothing changed.

- [ ] **Step 1: Write failing tests.** Fixture `lanFixture()`: PC1 `192.168.1.10` `…:01`, PC2 `.20` `…:02`, PC3 `.30` `…:03`, all `/24`, on Switch1 ports 1, 2, 3. On an empty state `lanPing(PC1 → 192.168.1.20)`: outcome `ok`, `path ['pc1','sw1','pc2']`, `rttMs 2`, four traces in order: ARP request (Switch1 `flooded` `[2,3]`, PC2 `accepted`, PC3 `accepted` the broadcast but learns nothing), ARP reply (Switch1 `forwarded [1]`), echo request (`forwarded [2]`), echo reply (`forwarded [1]`); Switch1 table `[{…:01,1,0},{…:02,2,0}]`; PC1 cache `[{.20,…:02}]`; PC2 cache `[{.10,…:01}]`; PC3 cache empty; `now` 1. A second ping → two traces only (cache hit). Ping `.99` → `arp-failed`, Switch1 learned PC1 only. After caching PC2, remove PC2's cable and `reconcileLan` → Switch1 loses the port-2 entry; ping `.20` → ARP cache hit, echo request flooded as unknown unicast, nobody accepts → `no-reply`. `advanceClock(s, 300)` empties MAC tables and ARP caches. Two switches in a chain (PC1–Switch1–Switch2–PC2) → `rttMs 3`, both switches learn both MACs on the right ports. Triangle of three switches → terminates, `ok`, the ARP request trace has `loop: true`. A configured PC with no cable → `no-route`; `10.0.0.5` from PC1 with no gateway → `no-route`; with gateway `192.168.1.1` nobody owns → `arp-failed`; with PC3 holding `.1` as its IP → `no-reply` (a PC does not route). `127.0.0.1` and the own IP → `self`, no traces. `'999.1.1.1'` → `bad-target`; unknown `fromId` → `no-ip-config`. Duplicate IPs (PC2 and PC3 both `.20`): both reply and PC1's cache holds the MAC of the reply processed last (pin which device that is for the fixture's link order). **Agreement (property test, 2000 seeded random loop-free networks of 2 to 8 devices with unique IPs and MACs, targets drawn from the devices' own IPs plus one unused address in the subnet, no loopback targets):** on a fresh state `lanPing(...).outcome` is `ok` or `self` exactly when `ping(...).ok`, and `rttMs` and `path` are equal when ok.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** Breadth-first frame queue, deterministic order (link order, then port order); immutable updates.
- [ ] **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `feat: lan engine with switching and arp`.

### Task 11: Terminal: Level 2 commands and realistic ping failures

**Files:**
- Modify: `src/netcore/terminal.ts`, `src/netcore/terminalPing.ts`; Create: `src/netcore/terminalLink.ts` (ipconfig /all, getmac, ip link, ifconfig), `src/netcore/terminalArp.ts` (arp -a, ip neigh); update the existing terminal tests whose expectations change (listed below)
- Test: `src/netcore/terminal.arp.test.ts`, `src/netcore/terminal.link.test.ts`, `src/netcore/terminal.pingLan.test.ts`

**Interfaces:**
- `runCommand(net, hostId, input, os, lan?: LanState): CommandResult`, with `CommandResult = { lines: string[]; clear?: boolean; lan?: LanState }` (`lan` present only when the command changed it). Without `lan` the terminal uses a fresh `emptyLanState()` for that one command. `ping` runs `lanPing` four times (icmp_seq 1 to 4) and prints from those outcomes. **The Unix terminal imitates Linux** (net-tools `ifconfig`/`arp`, iproute2 `ip`, iputils `ping`), matching the existing `eth0` ifconfig output; macOS differences are taught in lesson text only.
- Exact output (fields from the device; MACs via `formatMac`):
  - Windows `arp -a`: `Interface: 192.168.1.10 --- 0x4`, `  Internet Address      Physical Address      Type`, then per fresh entry sorted by IP the IP padded to 22 characters after two spaces, the `windows-arp` MAC padded to 22, then `dynamic` (e.g. `  192.168.1.20          00-00-5e-00-53-02     dynamic`). No entries or no IP: `No ARP Entries Found.`
  - Unix `arp -a`: `? (192.168.1.20) at 00:00:5e:00:53:02 [ether] on eth0` per entry; no entries: no lines (the implementer checks net-tools `arp.c`; if real output differs, follow it and say so in the report).
  - Unix `ip neigh` (also `ip neigh show`): `192.168.1.20 dev eth0 lladdr 00:00:5e:00:53:02 REACHABLE` when the entry is under 30 seconds old, `STALE` from 30 seconds until it expires.
  - Windows `ipconfig /all` (configured): `Windows IP Configuration`, ``, `   Host Name . . . . . . . . . . . . : PC1`, ``, `Ethernet adapter Ethernet:`, ``, `   Description . . . . . . . . . . . : Practice Ethernet Adapter`, `   Physical Address. . . . . . . . . : 00-00-5E-00-53-01`, `   DHCP Enabled. . . . . . . . . . . : No`, `   IPv4 Address. . . . . . . . . . . : 192.168.1.10(Preferred)`, `   Subnet Mask . . . . . . . . . . . : 255.255.255.0`, `   Default Gateway . . . . . . . . . : ` (value or empty). With no IP: the Media State line, Description, Physical Address, DHCP Enabled. Plain `ipconfig` is unchanged; any other option → `This practice terminal supports "ipconfig" and "ipconfig /all".`
  - Windows `getmac`: a blank line, `Physical Address    Transport Name`, `=================== ==========================================================`, then `00-00-5E-00-53-01   \Device\Tcpip_{7C3A1F52-9E4B-4D8A-B1C6-2F0E5D9A8B34}` (a made-up GUID), or `00-00-5E-00-53-01   Media disconnected` when the device has no cable.
  - Unix `ifconfig`: adds `        ether 00:00:5e:00:53:01  txqueuelen 1000  (Ethernet)` after the `inet` line (existing lines unchanged).
  - Unix `ip link` (also `ip link show`): `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000`, `    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00`, `2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP mode DEFAULT group default qlen 1000`, `    link/ether 00:00:5e:00:53:01 brd ff:ff:ff:ff:ff:ff`; with no cable the eth0 line is `2: eth0: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc fq_codel state DOWN mode DEFAULT group default qlen 1000`. Other `ip` objects → `Object "addr" is unknown, try "ip help".` (and the lesson says `ip addr` comes in Level 3); bare `ip` → `Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }`.
  - `arp` without `-a`, or with more words → `This practice terminal supports "arp -a".` `getmac` on Unix and `ip` on Windows are "not found" as today.
  - `help` lists the new commands for each OS.
- **Ping realism (changes three Phase 1 promises; record them in the report):** `no-ip-config` and `no-route` → Windows four `PING: transmit failed. General failure.` with `Lost = 4 (100% loss)` (was `General failure.`), Unix `ping: connect: Network is unreachable`; `arp-failed` → Windows four `Reply from 192.168.1.10: Destination host unreachable.` and `Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),` (real Windows counts these replies as received; was `Lost = 4`), Unix four `From 192.168.1.10 icmp_seq=N Destination Host Unreachable` and `4 packets transmitted, 0 received, +4 errors, 100% packet loss, time 3004ms`; `no-reply` → Windows four `Request timed out.` and `Lost = 4 (100% loss)`, Unix NO per-packet lines (Linux prints nothing for a lost packet; was the macOS-style `Request timeout for icmp_seq N`) then `4 packets transmitted, 0 received, 100% packet loss, time 3004ms`. `ok`, `self` and the unparseable-target messages are unchanged. Consequence: on a pure Level 1 or 2 LAN, a missing cable or an unused address on your own subnet now gives "Destination host unreachable" (ARP got no answer), and "Request timed out" appears only when the ARP cache still holds an address that no longer answers.

- [ ] **Step 1: Write failing tests (RF1, RF9).** Every exact line above, for both OSes, configured and unconfigured, cabled and not; `arp -a` after a ping lists the peer, before it shows `No ARP Entries Found.`; entries disappear after `advanceClock(lan, 60)`; `ip neigh` shows `REACHABLE` at age 0 and `STALE` at age 30; the command name stays case-insensitive as in Phase 1 (`ARP -a` works) while options are matched exactly (`-a`, `/all`, `link`, `neigh`), padded input is trimmed; `runCommand` with `lan` returns the updated `lan` after `ping` and none after `arp -a`. Ping outcome table: one test per outcome per OS. Update, never delete, the Phase 1 tests for `no-path`, unowned addresses, `different-network` and `no-ip-config` to the new strings (list each changed test in the report). Run a search over `src/content/lessons` for the old strings to confirm no Level 1 lesson text promises them (Phase 1 lessons only quote them for real-computer output, which stays true).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** Keep each terminal file under 300 lines. **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `feat: level 2 terminal commands and realistic ping failures`.

### Task 12: Builder and terminal UI: LAN state, MAC tables, ARP caches, clock

**Files:**
- Create: `src/labs/LanInspector.tsx`, `src/labs/LanInspector.module.css`
- Modify: `src/labs/BuilderLab.tsx`, `src/labs/TerminalLab.tsx`, `src/labs/labTasks.ts`
- Test: `src/labs/LanInspector.test.tsx`, `src/labs/BuilderLab.lan.test.tsx`, `src/labs/TerminalLab.lan.test.tsx`, `src/labs/labTasks.lan.test.ts`

**Interfaces:**
- `LabTask.check` becomes `(net: Network, lan: LanState) => boolean` (existing one-argument checks still type-check and behave the same); `evaluateLab(tasks, net, lan = emptyLanState())`.
- New task helpers in `labTasks.ts`: `switchLearned(net, lan, switchName, deviceName): boolean` (the named switch's fresh table holds the device's MAC on the port of the cable that joins them; false if the device is not cabled straight to that switch, or the names do not exist); `arpKnows(net, lan, hostName, otherName): boolean` (the host's fresh cache maps the other device's CURRENT IP to its CURRENT MAC).
- `TerminalLab` gains optional `lan?: LanState` and `onLanChange?: (lan: LanState) => void` (controlled when given; otherwise it keeps its own LAN state for its lifetime).
- `BuilderLab` gains optional `lanPanels?: { macTables?: boolean; arpCaches?: boolean; clock?: boolean }` (default: none, so Level 1 labs look and behave as before). It stores the raw LAN state, derives `reconcileLan(net, lan)` during render (no effect, no `setState` in an effect), passes it to every terminal and to the tasks, and resets it when the learner presses "Clear all tables".
- `<LanInspector net lan show={{ macTables, arpCaches, clock }} onWait={(seconds) => void} onClear={() => void}>`: one table per switch, caption "Switch1 MAC address table", columns Port, MAC address, Cable goes to (a teaching aid: a real switch does not know names), Age (s); empty: "Empty. Switch1 has not seen a frame yet."; one table per PC/server, caption "PC1 ARP cache", columns IP address, MAC address, Age (s); clock: "Time in this lab: 1 min 05 s", buttons "Wait 1 minute" and "Wait 5 minutes", "Clear all tables"; a `role="status"` line summarising the last change ("Switch1 now knows 3 addresses."). Tables use the stacked-card pattern under 36rem; MACs in Windows style, wrapping only at hyphens.

- [ ] **Step 1: Write failing tests (RF1, RF10).** Builder with `lanPanels` and three cabled, configured PCs: pinging PC1→PC2 from PC1's terminal fills Switch1's table with PC1 and PC2 on their ports and PC1's ARP cache with PC2; `arp -a` in PC1's terminal then lists PC2; "Wait 5 minutes" empties both; unplugging PC2's cable removes only its row; "Clear all tables" empties everything; without `lanPanels` no inspector renders (Level 1 labs unchanged: all existing BuilderLab tests pass untouched). `switchLearned`: false at mount; true after the ping; false after waiting 300 s; false when PC2 is cabled to Switch2 instead; it checks MAC and port, never IP, so a duplicate-IP setup where only PC3 answered never marks PC2 as learned; `arpKnows` false after PC2's IP changes and false when the cached MAC belongs to a different device than the one now holding that IP. Terminal controlled mode calls `onLanChange` once per ping. Axe clean with tables shown; keyboard reaches every button.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm check` → PASS; view the builder with the inspector at 1100 and 320 in both themes (tables stacked, no horizontal scroll). **Step 5: Commit** `feat: mac tables, arp caches and clock in the builder`.

---

### Tasks 13 to 18: Level 2 lessons

Every lesson task has the same shape as Phase 1 Tasks 16 to 21, with the Level 1 template (`src/content/lessons/level1/what-is-a-network/` for builder labs, `packet-vs-circuit/` for practice labs and the glossary guard). Files live in `src/content/lessons/level2/<folder>/`: `index.tsx` (default export), `s<N>-<name>.tsx` (one per section, components only), `sim.tsx` (+ `sim.module.css`, `sim.test.tsx`), `try.tsx` (+ test), `lab.tsx` (+ `labChecks.ts`/`labChecks.test.ts` for builder labs), `real.tsx`, `quiz.ts` + `quiz.test.ts`, `wrapUp.tsx`, `diagrams.tsx`, `lesson.module.css`, `logic.ts` + `logic.test.ts` (pure), `glossaryGuard.test.ts`, `index.test.tsx` (renders the real page at `/learn/level-2/<id>` with `renderLessonPage`). Registration: one loader line under the lesson's anchor in `loaders.ts` (`() => import('./lessons/level2/<folder>')`); `built: true`, honest `minutes` (8 to 60; expect 30 to 40 for these lessons) and `labIds` in `src/content/levels/level2.ts` (own object only); terms in the lesson's own glossary file. Shared code is consumed, never changed.

Steps for each lesson task:
- [ ] **Step 1: Write the failing logic tests** listed in the task (and the lab-check truth tables for builder labs).
- [ ] **Step 2: Run** `pnpm test src/content/lessons/level2/<folder>` → FAIL for the right reason.
- [ ] **Step 3: Implement the logic, then write the lesson** with the `netsteps-lesson-writing` skill: sections as listed (each a diagram, worked example or sim; `<Term>` on first use; "Go deeper" blocks for header fields, numbers, history and edge cases, naming the later level that covers more), the primary sim inside its section followed by "Notice three things:", try-it, lab, real-computer exercise, why it matters, quiz, recap and a 8-to-10-row cheat sheet. Run the accuracy audit (RF5) and write it into the report: each trap, the fact used, and its source.
- [ ] **Step 4: Verify.** `pnpm exec eslint src/content/lessons/level2/<folder>`, `pnpm typecheck`, `pnpm test src/content src/pages src/routes.test.tsx`; screenshots at 1100 and 320 in light and dark (sim first, middle, last; try-it; lab; quiz before and after; recap; `/learn`); then `pnpm check` and `pnpm build`.
- [ ] **Step 5: Commit** `feat: level 2 lesson <folder>` (explicit paths only).

Every index test asserts: recipe order and heading levels; the primary sim reaches its last step; sim + quiz → `completeLesson` once; quiz alone → not; try-it changes its verdict; the lab reports `completeLab` once (and not before it is really done); the real-computer part starts with "Only do this on your own device and network." and contains none of `/localhost|nmap|scan|spoof|arp -d|arp -s|sudo|ifconfig \w+ (hw|ether) /i`; axe clean.

### Task 13: Lesson 2.1 OSI and TCP/IP (`l2-osi-tcpip`, folder `osi-tcpip`)

**Consumes:** Task 1 registries, Task 6 helper. **Glossary file:** `level2OsiTcpIp.ts` (suggested ids: `application-layer`, `presentation-layer`, `session-layer`, `transport-layer`, `network-layer`, `data-link-layer`, `physical-layer`, `internet-layer`, `link-layer`, `reference-model`, `rfc`).

**Interfaces (`logic.ts`):**
- `type ModelKind = 'osi' | 'tcpip'`; `type LayerInfo = { number: number; name: string; job: string; pdu: string; examples: string[] }`; `OSI_LAYERS: readonly LayerInfo[]` (7 entries, top-down 7 to 1: Application, Presentation, Session, Transport, Network, Data link, Physical; PDUs data, data, data, segment/datagram, packet, frame, bits); `TCPIP_LAYERS` (4 entries, top-down: Application, Transport, Internet, Link, as named in RFC 1122).
- `osiToTcpIp(osiNumber: number): 'application' | 'transport' | 'internet' | 'link'` (7, 6, 5 → application; 4 → transport; 3 → internet; 2, 1 → link; `RangeError` outside 1 to 7 or not an integer).
- `layerJourney(model: ModelKind): { caption: string; side: 'sender' | 'wire' | 'receiver'; layer: number | null }[]` (OSI: 7 sender steps from 7 down to 1, one wire step, 7 receiver steps from 1 up to 7 = 15; TCP/IP: 4 + 1 + 4 = 9).
- `LAYER_ITEMS: readonly { item: string; osi: number }[]` (at least 12 unambiguous items: "a web page request (HTTP)" 7, "an email being sent (SMTP)" 7, "a DNS lookup" 7, "TCP" 4, "UDP" 4, "a port number" 4, "an IP address" 3, "a router choosing a path" 3, "a MAC address" 2, "a switch" 2, "an Ethernet frame" 2, "voltage on a copper cable" 1, "a hub repeating bits" 1); `generateLayerProblem(rng: Rng): Problem` ("At which OSI layer does <item> belong? Type a number from 1 to 7.", answer the layer number, explanation names the layer and its job).

**Sections:** why networks are built in layers (division of work, standard interfaces, change one layer without the others); the seven OSI layers (one subsection per group with a job and a real example; mnemonic in Go deeper); the TCP/IP model (four layers of RFC 1122; the five-layer model many textbooks use; mapping table OSI ↔ TCP/IP); a message going down and up (the primary sim); which device works at which layer (hub 1, switch 2, router 3, your computer all of them; "layer 3 switch" in Go deeper); where real protocols fit and where they do not (ARP between 2 and 3, TLS, the model is a map not the territory); common mistakes and myths. Go deeper: history (ISO 7498, 1984, revised as ISO/IEC 7498-1:1994; TCP/IP on the ARPANET from 1 January 1983); peer layers and headers (preview of the next lesson); OSI's own protocols that did not win.

**Primary sim** `sim-l2-layers` (`LAYERS_SIM_ID`): "Hi" goes from a browser on PC1 down the layers, across the cable as bits, up to PC2. A model toggle (OSI / TCP/IP) above the player swaps the steps (`layerJourney`); reaching the last step of either model finishes the sim. Compact vertical layout below 30rem.
**Try-it:** sort six items into layers with a select each; verdict box "All in the right layer" / "N to fix" with the reason for each wrong one (`LAYER_ITEMS`).
**Lab** `lab-l2-layers` (PracticeLab with `generateLayerProblem`, 5 problems). **Real computer:** `ipconfig /all` (Windows), `ifconfig en0` (macOS), `ip link` (Linux): find the layer 2 address (Physical Address / `ether` / `link/ether`) and the layer 3 address (IPv4 / `inet`); then the DevTools Network tab: each request is layer 7.
**Quiz focus:** a device's layer; OSI → TCP/IP mapping; which layer carries MAC addresses; "the internet runs on OSI" myth; a scenario ("the cable is unplugged: which layer failed?").

- [ ] **Logic tests:** `layerJourney('osi')` has 15 steps, step 0 is `sender` layer 7 and names "Application", step 7 is `wire` with `layer: null`, step 14 is `receiver` layer 7; `layerJourney('tcpip')` has 9 steps; captions are unique; `osiToTcpIp(5) === 'application'`, `(4) === 'transport'`, `(3) === 'internet'`, `(2) === 'link'`, `(1) === 'link'`; `0`, `8`, `2.5`, `NaN` throw; `generateLayerProblem` is deterministic per seed, its answer equals the item's `osi`, every item is reachable within 500 seeds.

**Accuracy traps to audit:** OSI is a reference model, not what the internet runs; RFC 1122 names four layers (Link, Internet, Transport, Application) and RFC 1123 covers applications; the five-layer model is a textbook teaching model; PDU names (segment for TCP, datagram for UDP, packet, frame, bits); session and presentation have no separate protocol layer in TCP/IP; Wi-Fi and Ethernet each span layers 1 and 2; switches can work at layer 3; do not place TLS firmly in one layer; the OSI publication year and standard number; "layer 8" jokes are out.

### Task 14: Lesson 2.2 Encapsulation and headers (`l2-encapsulation`, folder `encapsulation`)

**Consumes:** Task 3 (`encapsulate`, `overheadPercent`, `wireBytes`, `maxAppBytes`), Task 6. **Glossary file:** `level2Encapsulation.ts` (suggested: `decapsulation`, `trailer`, `mtu`, `padding`, `overhead`, `protocol-number`, `ethertype`).

**Interfaces (`logic.ts`):**
- `encapsulationSteps(appBytes: number, transport: TransportKind): { caption: string; side: 'sender' | 'wire' | 'receiver'; layers: LayerSize[]; showing: number }[]` (sender wraps application → transport → internet → link, one wire step, receiver unwraps link → internet → transport → application: 9 steps; `RangeError` passes through from `encapsulate`).
- `generateEncapsulationProblem(rng: Rng): Problem` with three kinds chosen by `rng`: frame size ("A <n>-byte message is sent with <TCP|UDP> over IPv4 over Ethernet. How many bytes is the Ethernet frame, counting its header and FCS but not the preamble?"), header bytes ("How many bytes of headers and trailer do TCP, IPv4 and Ethernet add together?" → 58; UDP → 46), padding ("How many padding bytes does Ethernet add?" for small UDP messages). `params` records kind, bytes and transport.

**Sections:** what encapsulation is (letters in envelopes in a parcel); what a header holds (addresses, a type or protocol number, a length, a checksum) and what a trailer is (only Ethernet's FCS here); step by step with real numbers (100 bytes → 120 → 140 → 158; primary sim here); unwrapping at the receiver and how each layer knows who comes next (EtherType 0x0800, IPv4 protocol number 6 for TCP and 17 for UDP, port numbers previewed); overhead, MTU and the smallest frame (1500-byte MTU, 1518-byte frame, 64-byte minimum with padding, 94.9 % on the wire for a full TCP frame); what changes on the way (switches pass frames unchanged; routers build a new frame for each link, covered in Level 3); myths. Go deeper: field-by-field header tables (Ethernet 6 + 6 + 2 and 4 FCS; IPv4 20-byte fields; TCP 20; UDP 8); preamble, SFD and the inter-frame gap are not part of the frame; VLAN tag (+4 → 1522); jumbo frames (non-standard, often 9000); TCP options make the real MSS smaller (often 1448).

**Primary sim** `sim-l2-encapsulation`: `encapsulationSteps(100, 'tcp')`, nested boxes growing with byte counts, then unwrapping. **Try-it:** message-size slider (0 to `maxAppBytes`) and a TCP/UDP toggle; shows each layer's size, padding, overhead % and on-wire efficiency, with "biggest that fits in one standard frame" at the maximum. **Lab** `lab-l2-frame-sizes` (PracticeLab, `generateEncapsulationProblem`, 5). **Real computer:** browser DevTools Network tab → a request → Headers (the HTTP headers are the application layer's own header; lower headers are added by the operating system and are not shown there). Wireshark only if the owner approves Q2.
**Quiz focus:** compute a frame size; which header is outermost; the receiver's unwrapping order; who adds the FCS; when padding appears.

- [ ] **Logic tests:** `encapsulationSteps(100, 'tcp')` has 9 steps, step 3 shows link total 158, the wire step's caption says 158 bytes; `encapsulationSteps(1461, 'tcp')` throws `RangeError`; `generateEncapsulationProblem` deterministic per seed; frame-size answers equal `encapsulate(...)` link total (e.g. 500 bytes TCP → 558, 1 byte UDP → 64); header-bytes answers 58 (TCP) and 46 (UDP); padding answers equal the link padding; all three kinds appear within 200 seeds.

**Accuracy traps:** the frame is 1518 bytes, the MTU 1500 is the frame's payload; the minimum frame of 64 bytes includes the FCS and excludes the preamble; the 14-byte header has no length of its own for IPv4 traffic (EtherType); IPv4 header 20 to 60 bytes, TCP 20 to 60; UDP 8; only the link layer adds a trailer here; switches do not change the frame; "segment" vs "datagram"; TCP may split data across many segments (later level); do not say headers are encrypted.

### Task 15: Lesson 2.3 Ethernet and MAC addresses (`l2-ethernet-and-mac-addresses`, folder `ethernet-and-mac-addresses`)

**Consumes:** Task 2 (`parseMac`, `formatMac`, `isMulticast`, `isBroadcast`, `isLocallyAdministered`, `ouiOf`, `macToBits`, `macForIndex`, `describeTypeField`), Task 5 (bits answers), Task 6, Task 11 (`getmac`, `ipconfig /all`, `ip link` in the terminal lab), Task 12 (`TerminalLab`). **Glossary file:** `level2Ethernet.ts` (suggested: `oui`, `ig-bit`, `ul-bit`, `locally-administered-address`, `random-mac-address`, `preamble`, `csma-cd`, `ieee-802-3`).

**Interfaces (`logic.ts`):**
- `type Nic = { name: string; mac: string; groups?: string[] }`; `nicDecision(nic: Nic, frame: { dst: string }): 'accept' | 'ignore'` (own MAC or broadcast → accept; a multicast address in `groups` → accept; anything else ignore; `RangeError` for unparseable MACs).
- `deliverySteps(): { caption: string; frame: { from: string; dst: string } | null; decisions: Record<string, 'accept' | 'ignore'> }[]` (fixed four-adapter shared segment: unicast PC1 → PC3, then a broadcast, then a multicast PC4 has joined).
- `inspectMac(input: string): { ok: true; canonical: string; oui: string; scope: 'unicast' | 'multicast' | 'broadcast'; admin: 'universal' | 'local'; firstOctetBits: string; styles: Record<'windows' | 'unix' | 'macos' | 'cisco', string> } | { ok: false; message: string }` (trims, then `parseMac`; friendly message for invalid input).
- `generateMacProblem(rng: Rng): Problem` with kinds: octet hex → decimal (numeric), octet hex → 8 bits (`answerText` bits, e.g. `5E` → `01011110`), "unicast (type 0) or multicast (type 1)?" (numeric 0/1, from the first octet's last bit).
- Terminal lab check: `macMatches(typed: string, expected: string): boolean` (`parseMac` both; any accepted notation counts).

**Sections:** what Ethernet is (IEEE 802.3 family; cables and fibre; speeds from 10 Mb/s to 400 Gb/s and beyond; Wi-Fi is a different standard with the same kind of address); the MAC address (48 bits, 6 octets in hex, how each OS writes it); reading a MAC address (OUI and the device part; I/G and U/L bits; documentation addresses `00-00-5E-00-53-xx`; random "private" Wi-Fi addresses); unicast, broadcast and multicast; the Ethernet frame field by field (primary sim here); sharing one wire: coax and hubs, collisions and CSMA/CD, half vs full duplex, and why switched full-duplex Ethernet has no collisions; why a device has both a MAC address and an IP address (MAC for this link only; ARP and routers come next); myths. Go deeper: OUI vs MA-M/MA-S blocks; on the wire each byte is sent least-significant bit first, so the I/G bit is the first bit sent; Ethernet II vs 802.3 length field (`describeTypeField`); speeds and cable names (10BASE-T, 100BASE-TX, 1000BASE-T); history (DIX Ethernet 1980, IEEE 802.3 1983).

**Primary sim** `sim-l2-frame-delivery`: four adapters on "a shared cable, like early Ethernet"; each step shows every adapter reading the destination and deciding (`deliverySteps`). **Try-it:** MAC inspector (`inspectMac`) with example buttons: a documentation unicast, broadcast, `01-00-5E-00-00-FB` (multicast), a random-looking `DA-A1-19-…` (local). **Labs:** `lab-l2-mac-practice` (PracticeLab, `generateMacProblem`, 5) and `lab-l2-find-mac` (a `TerminalLab` on a fixed two-PC network with an OS toggle; the learner runs `getmac`/`ipconfig /all` or `ip link` and types PC2's MAC into a labelled field; `onDone` when `macMatches`; the field accepts any notation). **Real computer:** Windows `getmac` and `ipconfig /all` (Physical Address); macOS `ifconfig en0` (`ether` line; note `en0` may be Wi-Fi or Ethernet depending on the Mac); Linux `ip link` (`link/ether`). Explain random Wi-Fi addresses and that a MAC is not secret but need not be posted publicly.
**Quiz focus:** bits in a MAC; which part is the OUI; the broadcast address; what an adapter does with a frame for another MAC; MAC vs IP roles.

- [ ] **Logic tests:** `nicDecision` accepts own MAC, broadcast and a joined multicast, ignores another unicast and a non-joined multicast; `deliverySteps` decisions match `nicDecision` for every step; `inspectMac('00-00-5E-00-53-01')` → unicast, universal, OUI `00:00:5e`, `firstOctetBits '00000000'`, styles as Task 2; `inspectMac('DA-A1-19-00-00-01')` → local; `inspectMac(' ')` and `'00:00:5e:00:53'` → `ok: false` with a message; `generateMacProblem` deterministic, bits answers equal the octet's 8 bits, unicast/multicast answers equal `isMulticast`; `macMatches('0:0:5e:0:53:2', '00-00-5E-00-53-02') === true`, `macMatches('', …) === false`.

**Accuracy traps:** 48 bits; OUI 24 bits (and other block sizes exist); I/G is the least-significant bit of the first octet and U/L the next one; minimum frame 64 bytes, maximum 1518 (1522 with a VLAN tag); EtherType values ≥ 0x0600; preamble 7 bytes + SFD 1; FCS is CRC-32 over destination to payload; CSMA/CD applies only to half duplex; MAC addresses can be changed in software and are randomised by many phones and laptops on Wi-Fi; a MAC address is not seen beyond the first router; macOS prints leading zeros dropped.

### Task 16: Lesson 2.4 Switches (`l2-switches`, folder `switches`)

**Consumes:** Task 8 (`switchFrame`, `ageMacTable`, `MAC_AGING_SECONDS`, `flushPort`), Task 10 (`lanPing`, traces), Task 12 (`BuilderLab` `lanPanels`, `switchLearned`), Task 6. **Glossary file:** `level2Switches.ts` (suggested: `mac-table`, `flooding`, `forwarding`, `filtering`, `aging-time`, `hub`, `collision-domain`, `broadcast-domain`, `switch-port`, `cut-through`, `broadcast-storm`, `unmanaged-switch`).

**Interfaces (`logic.ts`):**
- `learningSteps(): { caption: string; table: MacTable; decision: SwitchDecision | null; frame: { from: string; to: string } | null; now: number }[]` built by calling `switchFrame` (never hand-written tables) for: empty table; PC1 → PC3 (learn PC1, flood); PC3 → PC1 (learn PC3, forward to port 1 only); PC1 → PC3 again (forward to port 3 only); PC4 broadcast (learn PC4, flood); five minutes pass (`ageMacTable` at +300 s: empty); summary.
- `type TryState = { table: MacTable; now: number; mode: 'switch' | 'hub' }`; `trySend(s: TryState, from: string, to: string | 'broadcast'): { state: TryState; ports: number[]; action: 'forward' | 'flood' | 'filter' | 'repeat' }` (hub mode repeats to every other port and learns nothing); `tryWait(s, seconds)`; `tryUnplug(s, port)` (uses `flushPort`).
- `labChecks.ts`: `switchLabTasks(): LabTask[]`: (1) "PC1, PC2 and PC3 are each cabled to Switch1" (each PC's only link ends on Switch1), (2) "Switch1's MAC table shows PC1, PC2 and PC3, each on the port of its own cable" (`switchLearned` for all three), (3) "PC1 can ping PC3 and PC3 can ping PC1" (`canPing` both ways).

**Sections:** the problem a switch solves (one cable per device; a hub repeats every bit to everyone); how a switch learns (from the SOURCE address of every frame); forward, flood or filter (decision table; primary sim here); broadcasts and unknown destinations (flooding; one broadcast domain, one collision domain per port); forgetting: aging and moved devices (300 s; a cable unplugged flushes its port; a moved device is learned again on its first frame); inside a switch (store-and-forward checks the FCS first, about 12 µs for a 1518-byte frame at 1 Gb/s; cut-through starts sending earlier and cannot check the FCS first; full duplex; managed vs unmanaged; the table is often called a CAM table); more than one switch (a port can lead to many MACs; loops make broadcast storms, which spanning tree in Level 4 prevents; VLANs in Level 4); myths (a switch reads IP addresses; a switch sends everything everywhere; the home "router" box contains a switch). Go deeper: why 300 seconds and what happens when a table fills (it floods unknown addresses; no attack detail); IGMP snooping for multicast; layer 3 switches.

**Primary sim** `sim-l2-switch-learning` (`learningSteps`), with the table drawn beside the switch and the ports that receive the frame highlighted. **Try-it:** from/to selects (plus broadcast), "Wait 5 minutes", "Unplug PC2" and a Hub/Switch toggle; the verdict names the action and the ports (`trySend`). **Lab** `lab-l2-switch-table` (BuilderLab, palette `pc, switch`, initial: PC1 `192.168.1.10`, PC2 `.20`, PC3 `.30`, all `/24`, and Switch1, no cables; `lanPanels: { macTables: true, clock: true }`; steps: cable each PC to Switch1, ping PC1 → PC2 and PC1 → PC3 in the terminal, watch the table fill; "Break it on purpose": press "Wait 5 minutes" and see the table empty, then ping again). **Real computer:** with `ipconfig /all` / `ifconfig en0` / `ip link`, check whether you are on Ethernet or Wi-Fi and find the MAC address your home switch (inside the router box) has learned; explain that an unmanaged home switch has no screen to show its table. No commands beyond the safe list.
**Quiz focus:** what a switch learns from; what it does with an unknown destination; same-port frames; what aging means for a quiet device; broadcast domains with one switch.

- [ ] **Logic tests:** `learningSteps()` tables at each step equal the Task 8 scenario values (PC1 on 1, PC3 on 3, PC4 on 4; flood ports `[2,3,4]` then forward `[1]` then `[3]`; empty after +300 s); `trySend` hub mode repeats to all other ports and leaves the table empty; `trySend` with an unknown device name throws `RangeError` (callers use fixed selects; documented); after `tryUnplug(s, 2)` the PC2 entry is gone and the next frame to PC2 floods. Lab truth table: all goals false at mount; cabled + pinged → `[true, true, true]`; PC2 cabled to a second switch → goal 1 false, goal 2 false; after waiting 300 s → goal 2 false, goals 1 and 3 true; duplicate IPs on PC2 and PC3 → goals 2 and 3 not both true; direct PC1–PC3 cable → goal 1 false; distraction (PC4–PC6 on Switch2 learned) → goal 2 false; raw `ping` instead of `canPing` and "any 3 rows" instead of `switchLearned` each fail a test.

**Accuracy traps:** learns from the source address; floods unknown unicast, broadcast and (without IGMP snooping) multicast; filters frames whose destination is on the incoming port; default aging 300 s; link-down flushes entries on that port; switches do not change MAC addresses in the frame; collision domain per port, one broadcast domain per switch (until VLANs); store-and-forward delay = frame bits ÷ bit rate (12,144 bits ÷ 10⁹ ≈ 12.1 µs); cut-through cannot check the FCS before it starts forwarding; loops without spanning tree cause broadcast storms; the simulator stops a looping frame and says so.

### Task 17: Lesson 2.5 ARP (`l2-arp`, folder `arp`)

**Consumes:** Task 9 (`ARP_CACHE_SECONDS`, frames), Task 10 (`lanPing`), Task 11 (`arp -a`, `ip neigh`, ping outcomes), Task 12 (`lanPanels`, `arpKnows`), Task 6. **Glossary file:** `level2Arp.ts` (suggested: `arp-request`, `arp-reply`, `arp-cache`, `gratuitous-arp`, `arp-probe`, `proxy-arp`, `ndp`, `arp-spoofing` (definition only: "pretending to own another device's IP address by sending false ARP replies; see the security level")).

**Interfaces (`logic.ts`):**
- `arpSteps(): { caption: string; trace: FrameTrace | null; caches: Record<string, ArpCache>; table: MacTable }[]` built from `lanPing` on `lanFixture`-style network (PC1, PC2, PC3, Switch1): PC1 checks its cache (empty); ARP request broadcast "Who has 192.168.1.20? Tell 192.168.1.10"; Switch1 floods; PC3 hears it and keeps nothing; PC2 learns PC1 and replies to PC1 only; PC1 stores PC2's MAC; echo request and reply; a second ping with no ARP.
- `tryArp(s: LanState, target: '192.168.1.20' | '192.168.1.30' | '192.168.1.99'): { state: LanState; arpNeeded: boolean; outcome: LanPingOutcome; summary: string }`.
- `labChecks.ts`: `arpLabTasks(): LabTask[]`: (1) "PC1's ARP cache holds PC2's address" (`arpKnows(PC1, PC2)`), (2) "PC2's ARP cache holds PC1's address" (`arpKnows(PC2, PC1)`), (3) "PC1's ARP cache holds PC2 and PC3 at the same time" (both fresh).

**Sections:** the gap ARP fills (you know the IP, Ethernet needs the MAC); the ARP request (broadcast; fields; EtherType 0x0806); the reply and the cache (primary sim here); how long the cache lasts and what goes wrong (entries expire; an old entry for a device that left gives "Request timed out", an address nobody answers gives "Destination host unreachable"); talking to another network: ARP for the default gateway, not the far computer (theory; routers in Level 3); special ARP messages (gratuitous ARP, the RFC 5227 probe for duplicate addresses, proxy ARP in Go deeper; IPv6 uses Neighbor Discovery instead); ARP trusts everyone (no authentication, so false replies are possible; this is ARP spoofing, covered as a simulation in the security level; no how-to); myths (ARP crosses routers; ARP runs before every packet; a server answers ARP for everyone). Go deeper: the 28-byte ARP packet field by field (hardware type 1, protocol type 0x0800, lengths 6 and 4, operation 1 and 2), padded to a 64-byte frame; RFC 826's merge rule (why PC2 learns PC1 but PC3 does not); real cache lifetimes differ by system (state it without numbers unless sourced; say the simulation uses 60 s).

**Primary sim** `sim-l2-arp` (`arpSteps`), showing the frame's destination (broadcast vs unicast) and each device's cache. **Try-it:** pick a target IP and "Ping" (`tryArp`); shows "ARP needed: yes/no", the result line and the cache. **Lab** `lab-l2-arp-cache` (BuilderLab, palette `pc, switch`, initial: PC1, PC2, PC3 configured `192.168.1.10/.20/.30 /24`, cabled to Switch1; `lanPanels: { arpCaches: true, macTables: true, clock: true }`; steps: open PC1's terminal, run `arp -a` (empty), ping `192.168.1.20`, run `arp -a` again, look at PC2's cache in the panel, ping `.30`; "Break it on purpose": ping `192.168.1.99` and read the result; press "Wait 1 minute" and run `arp -a`). **Real computer:** Windows `arp -a` (sample includes the `static` rows `192.168.1.255 ff-ff-ff-ff-ff-ff`, `224.0.0.22 01-00-5e-00-00-16`, `239.255.255.250 01-00-5e-7f-ff-fa`, `255.255.255.255 ff-ff-ff-ff-ff-ff`, each explained); macOS `arp -a` (`? (192.168.1.1) at 0:0:5e:0:53:1 on en0 ifscope [ethernet]`, leading zeros dropped); Linux `ip neigh` (and `arp -a` if net-tools is installed). Ping your own router first so it is in the cache. Documentation MACs in all samples.
**Quiz focus:** the destination MAC of a request (broadcast); the reply (unicast); a far host → ARP for the gateway; what the cache saves; who learns what from a request.

- [ ] **Logic tests:** `arpSteps()` traces equal Task 10's fixture trace (request flooded to ports 2 and 3, reply forwarded to 1); PC3's cache stays empty in every step; the last step has no ARP trace; `tryArp(empty, '192.168.1.20')` → `arpNeeded true`, `ok`; then `.20` again → `arpNeeded false`; `.99` → `arp-failed`; summaries name the IPs. Lab truth table: false at mount; after PC1 pings PC2 → `[true, true, false]`; after also pinging PC3 within 60 s → `[true, true, true]`; after `advanceClock(60)` → all false; PC2's IP changed after caching → goal 1 false; duplicate IP (PC3 also `.20`) → goal 1 is true only when PC1's cached MAC for `.20` is PC2's MAC (Task 10 pins which reply wins; the test asserts the resulting goal value for that fixture); distraction (PC4/PC5 caches full) → unchanged.

**Accuracy traps:** RFC 826 (1982); EtherType 0x0806; ARP stays inside one broadcast domain; the request's target MAC is all zeros and its frame goes to ff:ff:ff:ff:ff:ff; replies are normally unicast; the target learns the sender, others only update existing entries (RFC 826); cache lifetimes vary by OS (do not state Windows or Linux numbers without a source); Windows `arp -a` shows extra static rows; macOS drops leading zeros; IPv6 uses NDP (ICMPv6), not ARP; ARP spoofing is named, not taught.

### Task 18: Lesson 2.6 Error detection: parity, checksum, CRC (`l2-error-detection`, folder `error-detection`)

**Consumes:** Task 4 (all of `checksum.ts`), Task 5 (bits answers), Task 6. **Glossary file:** `level2ErrorDetection.ts` (suggested: `parity-bit`, `even-parity`, `odd-parity`, `bit-error`, `burst-error`, `noise`, `ones-complement`, `xor`, `generator`, `remainder`, `codeword`, `error-correction`, `hamming-distance`).

**Interfaces (`logic.ts`):**
- `crcSteps(data = '11010011101100', generator = '1011'): { caption: string; working: string; at: number | null; remainder: string | null; verdict: 'ok' | 'error' | null }[]` (append zeros; one step per XOR from `crcDivisionSteps` (9 for the default); remainder `100`; codeword sent; receiver divides → `000`, "no error found"; bit 3 flipped → remainder `101`, "error found"; a final step flipping bits 0 and 7 → `000`, "not noticed", with the caption saying why).
- `compareChecks(codeword: string, flipped: readonly number[]): { parity: 'caught' | 'missed'; checksum: 'caught' | 'missed'; crc: 'caught' | 'missed' }` for the try-it's fixed 16-bit message (parity over the bits, Internet checksum over the two bytes, CRC with generator `1011`); `RangeError` for out-of-range indexes.
- `generateCrcProblem(rng: Rng): Problem` with kinds: even or odd parity bit (numeric 0/1), CRC remainder (`answerText` bits, data 4 to 8 bits, generator from `1011`, `1101`, `10011`), "remainder of this received codeword" (`answerText` bits; zero means no error found).

**Sections:** why bits go wrong (noise, interference, weak signals; detection vs correction; "detect and resend" belongs to other layers); parity (even and odd; `1011001` → even parity bit 0; one flip caught, two missed); checksums (add it all up; the Internet checksum of RFC 1071 with the worked example → `0x220D`; the IPv4 header example → `0xB861` and the receiver's check giving zero; the weakness: swapped words give the same sum); CRC (division with XOR, no carries; `11010011101100 ÷ 1011` → remainder `100`; primary sim here); what a CRC catches and misses (all single-bit errors; all bursts up to the remainder's length; errors that are a multiple of the generator slip through, shown by flipping bits 0 and 7; do not claim "every odd number of errors" for these generators); where each one is used (Ethernet and Wi-Fi FCS: CRC-32; IPv4 header checksum; TCP and UDP checksums; parity in some memory and serial links); detection is not correction and not security (Ethernet drops a bad frame and does not resend; TCP resends later; a CRC is not a security check because anyone can recompute it; Hamming codes and ECC in Go deeper); myths. Go deeper: CRC as polynomials (`1011` = x³ + x + 1); CRC-32's polynomial and the check value `CBF43926` for "123456789"; why IPv6 dropped the header checksum; the UDP checksum is optional in IPv4 and required in IPv6.

**Primary sim** `sim-l2-crc-flip` (`crcSteps()`): the long division row by row, then the receiver check, then a flipped bit. **Try-it:** a row of 16 clickable bit buttons (each a toggle with an accessible name "Bit 5, currently 1"); flipping bits updates three verdict boxes ("Parity: caught / not noticed", "Checksum: …", "CRC: …") from `compareChecks`. **Lab** `lab-l2-crc-practice` (PracticeLab, `generateCrcProblem`, 5; the lab text says that after a wrong answer the worked answer is shown). **Real computer:** pending owner Q3 (read-only error counters); if not approved, `realComputer` is left out of this lesson and the lesson says where error counting shows up instead.
**Quiz focus:** what parity misses; compute an even parity bit; what a zero remainder means; the checksum's blind spot; what Ethernet does with a damaged frame.

- [ ] **Logic tests:** `crcSteps()` has the 9 XOR steps with `at` equal to `0,1,2,3,7,8,9,10,11`, remainder `100`, receiver remainder `000` → `ok`, bit 3 flipped → `101` → `error`, bits 0 and 7 flipped → `000` → `ok` (missed); `compareChecks` on the try-it message: one flip → all three caught; two flips in one byte two apart → parity missed, CRC caught; swapping the two bytes' positions is not a flip (documented); `generateCrcProblem` deterministic; CRC answers equal `crcRemainder` (e.g. data `1001`, generator `1011` → `110`); parity answers equal `parityBit`; all kinds appear within 200 seeds; out-of-range flip index throws `RangeError`.

**Accuracy traps:** parity catches any odd number of flipped bits and misses any even number; the Internet checksum is a 16-bit one's-complement sum, complemented; the IPv4 checksum covers the header only and is recomputed by every router (TTL changes); IPv6 has no header checksum; Ethernet's FCS is CRC-32 over destination address to end of payload; damaged Ethernet frames are dropped silently, not resent; a CRC of degree r catches every burst of length ≤ r; neither `1011` nor CRC-32's polynomial has an (x + 1) factor, so do not claim they catch every odd number of errors; do not quote CRC-32 Hamming-distance figures without a cited source; detection is not correction; CRC is not a cryptographic hash.

---

### Task 19: Merge Level 2 lessons and check the registries

**Files:**
- Modify: `src/content/curriculum.test.ts`
- Test: same

- [ ] **Step 1: Merge** each lesson branch into the phase branch in course order (2.1 to 2.6), running `pnpm test src/content src/pages src/routes.test.tsx` after each. Expected: `level2.ts` and `loaders.ts` merge without conflicts (separate hunks under separate anchors); if git still reports a conflict, keep both sides' lines in course order and never reformat others. Glossary files cannot conflict (one per lesson); `lessons.integration.test.ts` reports any duplicate key across files: keep ONE definition (the one that fits both lessons), move it to `level2Core.ts`, and update the other lesson's file.
- [ ] **Step 2: Write the failing assertion** in `curriculum.test.ts`: built lessons are exactly the twelve ids of Levels 1 and 2 in course order (`l1-what-is-a-network`, `l1-lan-wan-man`, `l1-topologies`, `l1-client-server-p2p`, `l1-bandwidth-latency`, `l1-packet-vs-circuit`, `l2-osi-tcpip`, `l2-encapsulation`, `l2-ethernet-and-mac-addresses`, `l2-switches`, `l2-arp`, `l2-error-detection`); every Level 2 lesson has at least one lab id starting `lab-l2-`; no Level 3+ lesson is built. It fails only if a merge is missing.
- [ ] **Step 3: Check** `lessons.integration.test.ts` passes: twelve distinct primary sim ids, distinct lab ids (seven in Level 2), no duplicate glossary keys, every `<Term>` id exists.
- [ ] **Step 4: Run** `pnpm check` → PASS; `pnpm build` → PASS (each Level 2 lesson its own chunk). **Step 5: Commit** `test: exactly twelve built lessons`.

### Task 20: Level 2 on the course map, landing page, profile and sitemap

**Files:**
- Modify only if a test below fails: `src/pages/*`, `scripts/make-seo.ts`
- Test: `src/pages/CourseMap.level2.test.tsx`, `src/pages/Landing.level2.test.tsx`, `scripts/make-seo.level2.test.ts`

- [ ] **Step 1: Write the tests (real curriculum).** `/learn`: the Level 2 card lists six lesson links to `/learn/level-2/<id>` with their minutes and no "Coming soon"; Levels 3 to 7 still say "Coming soon"; the overall count reads `0 of 12` for a new learner and `7 of 12` with all of Level 1 and lesson 2.1 completed; the Level 2 ring shows `1/6`; the continue button for a learner who completed all six Level 1 lessons links to `/learn/level-2/l2-osi-tcpip`; a lab dot appears on lesson 2.3 only when BOTH `lab-l2-mac-practice` and `lab-l2-find-mac` are completed. Lesson 1.6's next link reads "Next: OSI and TCP/IP"; lesson 2.6 ends with "Back to the course map". Landing: five levels say "Coming soon". Profile: Level 2 counts appear. `buildSitemap` lists all twelve lesson URLs. There is no locking: every built lesson is reachable by URL and by link for guests (spec §9 has no gating).
- [ ] **Step 2: Run** → each test passes or fails for a real gap; fix only real gaps (expected: none, the platform already handles built lessons generically).
- [ ] **Step 3: Look at it** in `pnpm dev`: `/learn` at 2560, 1366 and 320 in both themes (equal-height cards, no horizontal scroll), and one Level 2 lesson at 2560 (three-column layout with the key-terms rail).
- [ ] **Step 4: Run** `pnpm check` → PASS. **Step 5: Commit** `test: level 2 on the course map and landing page`.

### Task 21: Phase 2 final verification

- [ ] **Step 1:** `pnpm check` → PASS (pristine); `pnpm build` → PASS; `dist/sitemap.xml` lists twelve lessons.
- [ ] **Step 2: Guest walkthrough** (`pnpm preview`, a fresh browser profile, signed out): `/learn` → lesson 2.1 → finish the sim (both models) and quiz → "completed" shows and `/learn` reads 1 of 12; lessons 2.4 and 2.5: do each builder lab end to end (cables, pings, `arp -a`, "Wait 5 minutes") and see the lab dot; lesson 2.6: flip bits in the try-it; reload: guest progress persists in `localStorage`; sign-in is not needed for anything.
- [ ] **Step 3: Signed-out progress check:** with Supabase env absent (as in tests) the app runs as guest-only; if the owner's env is present, sign up a throwaway account only if the owner asks (never read `.env.local`); otherwise state "signed-in sync not re-tested in Phase 2 (no schema change)".
- [ ] **Step 4: Safety and leak checks:** search `src/content/lessons/level2` for `/arp -d|arp -s|spoof(ing)? (step|how)|nmap|scan|sudo|macchanger/i` → only the glossary/theory mentions allowed by the Global Constraints; search the repo and `dist/` for `service_role`/`SERVICE_ROLE` → none; `.env.local` untracked.
- [ ] **Step 5:** write the phase summary in the ledger (what was built, deviations, deferred minors). No commit unless files changed.

### Task 22: Whole-branch review

- [ ] **Step 1:** dispatch the most capable available reviewer over `git diff <phase-2 base>..HEAD` with this plan, the spec, CLAUDE.md and both skills: spec coverage of every Level 2 topic; RF1 to RF10; the accuracy audits (recompute every number in the six lessons and in Tasks 2 to 4); terminal strings vs real tools; agreement test between `ping` and `lanPing`; file caps; no React in pure paths; no shared-file edits by lesson tasks outside their allowed lines.
- [ ] **Step 2:** fix Critical and Important findings in fix rounds (each with a failing test first where code changes); ledger the Minors.
- [ ] **Step 3:** `pnpm check` and `pnpm build` → PASS after the fixes. **Step 4: Commit** fix commits only.

---

## Dependency order and parallel plan

| Task | Needs | Touches (conflict-relevant) |
| --- | --- | --- |
| 1 pre-flight | none | tests in src/pages, src/content; registries; skills; CLAUDE.md |
| 2 mac/frames | 1 | src/netcore/mac.ts, frames.ts |
| 3 encapsulation | 1 | src/netcore/encapsulation.ts |
| 4 checksum | 1 | src/netcore/checksum.ts |
| 5 practice text answers | 1 | src/labs/practice.ts, PracticeLab.tsx |
| 6 svg scale | 1 | src/sim/svgScale.ts, netsteps-coding skill |
| 7 network model + builder | 2 | network.ts, fixtures, builderReducer, DevicePanel, BuilderCanvas |
| 8 switching | 2 | src/netcore/switching.ts |
| 9 arp | 2 | src/netcore/arp.ts |
| 10 lan engine | 7, 8, 9 | src/netcore/lan*.ts |
| 11 terminal | 10 | src/netcore/terminal*.ts and their tests |
| 12 builder/terminal UI | 11 | BuilderLab, TerminalLab, labTasks, LanInspector |
| 13 L2.1 OSI | 1, 6 | own folder, own glossary file, own anchor, own level2.ts object |
| 14 L2.2 encapsulation | 3, 6 | same pattern |
| 15 L2.3 Ethernet | 2, 5, 6, 11, 12 | same pattern |
| 16 L2.4 switches | 8, 10, 12, 6 | same pattern |
| 17 L2.5 ARP | 9, 10, 11, 12, 6 | same pattern |
| 18 L2.6 error detection | 4, 5, 6 | same pattern |
| 19 merge + twelve | 13 to 18 | curriculum.test.ts |
| 20 course map checks | 19 | page tests only |
| 21 final verification | 20 | none |
| 22 whole-branch review | 21 | fixes |

**Waves (at most three agents at once; Phase 1 showed more than three overloads this machine and OneDrive causes EBUSY test-load failures):**

1. Wave 1: Task 1 alone, in the main folder on a new branch `phase-2-level-2`.
2. Wave 2: Tasks 2, 3, 4 in parallel.
3. Wave 3: Tasks 5, 6, 8 in parallel.
4. Wave 4: Tasks 7, 9 and lesson Task 13 (L2.1, the Level 2 template: review it with the most capable reviewer before Tasks 14 to 18 copy its shape).
5. Wave 5: Task 10, lesson Tasks 14 and 18.
6. Wave 6: Task 11 (Tasks 14 and 18 continue or are in review).
7. Wave 7: Task 12 and lesson Task 15 (15's terminal lab needs Task 12's `TerminalLab`; start its theory and logic after Task 11, its lab after Task 12 merges).
8. Wave 8: lesson Tasks 16 and 17.
9. Wave 9: Tasks 19, 20, 21, 22 in order.

**Worktrees:** every parallel agent works in its own git worktree OUTSIDE OneDrive (Phase 1 ruling), e.g. `C:/Users/abarve01/worktrees/netsteps-p2-t02` on branch `p2-t02-mac` from the phase branch's current head, with `pnpm install --frozen-lockfile --offline` (about 30 s) and a dev server on its own port (`pnpm exec vite --port 52<NN> --strictPort`). The controller merges finished, reviewed branches into `phase-2-level-2` in dependency order and re-runs `pnpm check` after each merge. Shared-engine tasks are merged before any lesson that consumes them branches off. Reviewers are read-only and may run alongside implementers.

**Registry conflicts to expect:** none from `glossary/index.ts` (Task 1 pre-spreads every file); none expected from `loaders.ts` (one anchor per lesson) or `levels/level2.ts` (each lesson's three changed lines are in a different object); `curriculum.test.ts` changes only in Tasks 1 and 19. Shared-engine tasks in the same wave touch disjoint files; Tasks 7 and 12 both touch builder files and are in different waves.

## Estimate

- Shared engine (Tasks 1 to 12): about 3,000 lines of code and 5,000 lines of tests; 12 implementer runs plus reviews and typically one fix round each. Roughly 25 to 35 agent-hours.
- Lessons (Tasks 13 to 18): each about 3,500 to 4,500 lines including tests (Level 1 lessons were similar), 30 to 40 minutes of reading each; implementer, review, one or two fix rounds. Roughly 6 to 8 agent-hours each, 36 to 48 in total.
- Integration and review (Tasks 19 to 22): 6 to 10 agent-hours.
- Wall clock with three agents at once: about 4 to 6 working days, dominated by `pnpm check` runs (about 10 minutes each on this machine inside OneDrive; faster in worktrees outside it) and review rounds.
- Model mix suggestion (Phase 1 spend note): capable-but-cheaper models for shared-engine implementers and reviewers; the most capable model for the Task 10 review (central correctness), the six lesson accuracy reviews and Task 22, budget permitting.

## Open questions for the owner

1. **Q1 Safe command list.** Level 2 real-computer exercises need `getmac`, `ipconfig /all`, `ip link` and `ip neigh` (all read-only, no admin rights) in addition to CLAUDE.md's current list (`ipconfig`, `ifconfig`, `ping`, `tracert`/`traceroute`, `nslookup`, `arp -a`, DevTools). May Task 1 add them to CLAUDE.md? Default if no answer: yes for these four, nothing else.
2. **Q2 Wireshark.** The spec's Level 2 lab table offers an optional first look at Wireshark (capture a ping, find the MAC addresses). It means installing software and capturing traffic. Include it as a clearly optional exercise in lesson 2.3 or 2.5, or leave it out? Default: leave it out of Phase 2 and mention Wireshark by name only.
3. **Q3 Error counters for lesson 2.6.** The only natural real-computer exercise for error detection is reading your adapter's error counters (`netstat -e` on Windows, `ip -s link` on Linux, `netstat -I en0` on macOS; all read-only). Allow them? Default: no, and lesson 2.6 has no "On your own computer" part.
4. **Q4 Branch base.** Phase 1 is on `phase-1-platform-and-level-1` and not yet merged to `main`. Start Phase 2 on `phase-2-level-2` from its current head (`0fd1b79`), or merge Phase 1 to `main` first? Default: branch from `0fd1b79`; local commits as in Phase 1, never push.

## Owner answers (2026-11-27)

1. **Q1: yes.** `getmac`, `ipconfig /all`, `ip link`, `ip neigh` are approved. The controller already added them to the safe-command list in `CLAUDE.md` (line "On your own computer"). Task 1 only needs to confirm the line is present and update the `Layout` line.
2. **Q2: leave Wireshark out.** Mention it by name only.
3. **Q3: default (no).** Lesson 2.6 has no "On your own computer" part.
4. **Q4: branch `phase-2-level-2` from `0fd1b79`, local commits only.** The owner pushes (or tells the controller to push) when ready. Phase 1 stays on `phase-1-platform-and-level-1`.
