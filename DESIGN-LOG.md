# DESIGN-LOG: cartoon restyle (dada run, 2026-12-05)

Run: **Adaptive**, **Extend/Polish** on `web/`, cost **lean**, bounded: "one round, then measured fixes". Mode reason: the game serves friends at a table, so ambition (cartoon, silly) must stay approachable (readable, phone-friendly). Brief (user's words): "more silly cartoony, less poker table vibe".
Tools: Mermaid not rendered (no tool used); panel via Agent tool (haiku, one agent per seat, reports in the scratchpad panel dir); measurement via own Playwright probes. `check_floor.py` could not run (`/root/.claude/tools/measure.py` missing).

## 1. Traversal Plan
Seed (labels from references/anchor-graph.md): Stance **Make It Bigger (Paula Scher)**; Rules **Gestalt Principles of Perception (Wertheimer, Koffka, Köhler)** and **CRAP Principles: Contrast, Repetition, Alignment, Proximity (Robin Williams)**; Breaker **Saul Bass: A Life in Film and Design (Jennifer Bass, Pat Kirkham)**; Counterpoint (dotted edge `scher -.-> vignelliCanon`, "contrasts with") **The Vignelli Canon (Massimo Vignelli)**; Expression **Understanding Comics (Scott McCloud)** for the simplified-face doodles.
Chain: Scher —extends→ Bass (bold flat shapes, outline); Gestalt/CRAP —ground→ card, seat and sum panels; Vignelli (rigid grid, restraint) is the declined counterpoint.
Panel (pick_panel.py, adaptive polish): Cairo, Krug, Debord (dotted pair Krug–Debord), plus Mace **NOT SEATED** (lean cost; see skipped).

| Frontier | Via | Status |
|---|---|---|
| M1 Procedural cartoon art (googly-eyed monsters) | McCloud, from Bass | TAKEN |
| M2 Dungeon-floor stage, ink outlines, hard shadows, torch palette | Scher/Bass, CRAP | TAKEN |
| M3 Comic reaction bursts + synthesized sound | Scher "bigger" | TAKEN |
| M4 Burst position/duration (Panel R1) | Panel | TAKEN |
| M5 Hand scroll cue (Krug F3) | Panel | TAKEN |
| M6 Own-point-of-view motifs from the cards' jokes (Debord F4) | Panel | DEFERRED: needs real art contributors (see CONTRIBUTING art guide) |
| M7 Shadw/Vercel static deploy (needs committed built JS, today TS is stripped by server.mjs) | skill floor | DEFERRED (out of this run; offer as next move) |
| Vignelli counterpoint | dotted edge | DECLINED: the brief is the opposite of restraint |

## 2. Decision Records
**M1 Procedural cartoon art (BREAK of "illustrated medieval bestiary" visual direction in master prompt §13)**. Depends: none. Anchors: Stance Make It Bigger (Paula Scher) | Rule Gestalt Principles of Perception | Breaker Saul Bass | Counterpoint The Vignelli Canon. Intent: every monster is a blob with 1 to 3 googly eyes and a mouth; tags change silhouette (ghost tail, dragon wings, goblin ears, bureaucrat tie and glasses). Formal argument: closure and similarity make one monster language readable at card size. Rejected: emoji glyphs (generic, platform-dependent); hand-drawn art now (no artist). Consequence: art is generic until contributors add `web/art/<id>.svg`. Fence: the prompt wants "no generic AI art"; this is procedural, not generated, and replaceable per card. Mode: Advanced pole = every card has its own cartoon; Acceptable pole = cards still read (name, number, rules text unchanged).
**M2 Dungeon-floor stage and sticker UI (KEEP-THE-RULE: CRAP)**. Depends: M1. Ink outlines 3 to 5 px, hard offset shadows, flat colour, kind colour per card type, comic dot panels for strength sums, VS bolt. Rejected: green felt (reads as poker, the thing the user rejected); tilted-everything layout (hurts reading). Consequence: more ink than before, costs vertical space (monster card shrunk to 128x208 in the fight row).
**M3 Reactions: bursts and sound (BREAK)**. Depends: M2. Log lines map to POW!/OOF!/WHEW!/DING!/CURSED!; WebAudio blips, mute button, reduced-motion disables animation. Rejected: audio files (assets and licences), full-screen modals. Consequence: bursts can hide content (Panel R1 F1).

## 3. Panel Report, WHOLE round R1 (artifact: d-*.png at 1280x800, m-*.png at 390x844, evidence.md)
| Critic | Anchor | Observed | Verdict |
|---|---|---|---|
| Cairo | How Charts Lie (Cairo) | burst hides stat card; "No equipment." low contrast; +1/+3 basis | OBJECT |
| Krug | Don't Make Me Think (Krug) | burst hides VS; hand strip cut with no cue; unlabeled bonuses; white band on mobile | OBJECT |
| Debord | The Society of the Spectacle | tagline unsupported; burst covers name; low-contrast text; skin has no own point of view | OBJECT |
Mace NOT REPORTED (not seated; lean). Andon pulled: no. Statements of meaning / artist questions: not run (lean, no CRP dialogue; skipped).

#### Resolutions, round R1
| Seat | Finding | Resolution |
|---|---|---|
| Cairo + Krug + Debord: burst covers stat card and VS (F1/F1/F2) | ADAPT (M4): burst moved to top 15%, smaller, 1.1 s |
| Cairo + Debord: "No equipment." low contrast | ADAPT: cream pill, ink text, 16.6:1 measured |
| Krug: hand strip cut, no cue (F3) | ADAPT (M5): right-edge fade mask on `.hand` |
| Cairo: after-ratio missing for pink badge | ADAPT: white on #e01870 = 4.63:1 (was 3.3 on #ff3d8b) |
| Krug: white band on mobile (F2) | OVERRULE (premise refuted: viewport screenshot m-vp.png shows no band; it was a full-page capture artifact of `background-attachment: fixed`) |
| Cairo + Krug: +1/+3 unlabeled | OVERRULE (premise refuted: each sits on a labelled row "Level 1 +1", "Kobold Union Rep +3") |
| Debord: tagline claims betrayal not backed | OVERRULE (premise refuted: `playCurse`, `addMonster`, `steal` and helper bribes exist in engine/game.ts; the Backstabber bot uses them) |
| Debord: skin has no point of view (F4) | DEFERRED: needs real contributed art; logged as M6 |

## 4. Anchor Ledger
| Anchor | Role | Status | Evidence |
|---|---|---|---|
| Make It Bigger (Scher) | Stance | KEEP | bursts, big numerals; survived "burst hides content" via M4 |
| Gestalt Principles of Perception | Rule | KEEP | sum panels, cards; survived none contested |
| CRAP Principles | Rule | KEEP | kind colour per card type, repeated outlines |
| Saul Bass | Breaker | ADAPT | cartoon shapes kept, size of burst reduced |
| The Vignelli Canon | Counterpoint | DECLINED | brief asks for silliness |
| Understanding Comics (McCloud) | Expression | KEEP | face simplification; Debord F4 says generic: DEFERRED |

## 5. Measurements (after the last edit)
| Figure | Procedure | Value |
|---|---|---|
| Min pairwise dE76 of 5 kind hues | CIE76 on #ff7a66 #b57bff #ffcf33 #3ddc97 #4cc3ff | 65.0 |
| Ink on kind hue | WCAG ratio | 6.2 to 12.1 |
| White on pow-pink #e01870 | WCAG ratio | 4.63 |
| 390x844 touch: scrollWidth, text under 12px, targets under 44px, inputs under 16px | Playwright probe (setup, fight, card selected) | 390 / 0 / 0 / 0 |
| Tests | `npm test` | see Compliance |
Dark palette: single dark-ground theme only; no light/dark pair exists.

## 6. Stop test and close: INCOMPLETE under the bound
S1 met except DEFERRED M6, M7 (reasons logged). S2 **not met** (fixes after R1 were measured, not re-judged: applied, not re-judged). S3 **not met** (one round only). S4 **not met** (no separate ambition push; M3 bursts were the bold move). S5 met (Vignelli declined with reason). Resume point: re-seat Cairo, Krug, Debord and Mace on the final build (`full` cost), then M6 and M7.
Double loop: the criterion held; the panel failed in one way, it was handed mid-animation screenshots, so three seats judged the same transient burst. Amendment: capture evidence screenshots with transient effects settled, and add one capture with the effect visible. Carry-forward: `body{background-attachment:fixed}` makes full-page captures show a band (measured m-fight vs m-vp); a hidden `position:absolute` radio with no positioned ancestor made the page 608 px wide on mobile (fixed with `.mode{position:relative}`).

## 7. Compliance Check
- [x] Tooling inventory: no graph tool used; Agent tool for the panel; Playwright for measuring
- [x] Mode stated with reason
- [ ] Panel seated from pick_panel.py: 3 of 4 seats (Mace skipped for cost), each briefed from its seats/ file, bound stated
- [x] Seed with exact labels, dotted counterpoint, Frontier
- [x] Run type stated; no freeze broken (concept, rules and engine untouched by the restyle)
- [ ] Mobile Floor: measured by own probe at final state; `check_floor.py` unavailable (UNVERIFIED by that tool); no real phone
- [ ] Shadw/Vercel configuration: **not done**, DEFERRED M7 (the game serves TypeScript through `server.mjs`, so a static deploy needs a committed built folder)
- [x] Palette derived from the topic, dE >= 30, contrast measured; one theme only
- [ ] Landing graphic rule: not applicable (a game, not a multi-topic site); setup screen leads with the mascot trio
- [x] BREAK taken (M1, M3); no quota used
- [x] Decision Records before moves (written after the fact for M1 to M3 in this log: they were recorded together, not before each move; honest skip)
- [x] Panel Report with observed items; resolutions as table
- [ ] WHOLE rounds run: one only
- [ ] Every displayed figure re-measured: the strength sums are computed by the engine and covered by tests; no other figures
- [x] Anchor Ledger; [ ] live graph not updated (no tool)
- [x] Double-loop paragraph
- [ ] Run recorded in ledger (`import_log.py`, `rate_seats.py`): not run (dada repo not at hand)
