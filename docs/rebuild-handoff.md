# KHAOTIC — CODEX REBUILD HANDOFF

## Objective

Rebuild the Khaotic mobile party-game screens shown in the four supplied PDFs. Reproduce the actual composition, wording, content fields, choices, selected states, and phase transitions as faithfully as the images allow. This is a **reconstruction brief, not permission to redesign the app**.

**The references represent a timed writing/submission phase followed by a play/answer phase.** The bright, cartoon-style ten-screen redesign is the primary visual reference for the *play* phase. The eleven-page `Khaotic_all_pages.pdf` is the primary writing-phase reference. Preserve their differences; do not silently merge both visual treatments into a new design.

Do not deploy, publish, connect a backend, change frameworks, or modify unrelated parts of an existing application. If rebuilding inside a repo, retain its current architecture and only implement these specified screens. Use locally defined mock players and content for preview until real data sources are explicitly provided.

## Source precedence and inventory

| File | Pages | What it documents | Role |
|---|---:|---|---|
| `Khaotic_All_10_Redesigned_Screens(1).pdf` | 10 | Full-color comic/cartoon **play/answer** screens, one for each game type | **Visual authority for the playing phase** |
| `Khaotic_all_pages.pdf` | 11 | Styled **writing/submission** examples for the ten game types, plus separate final punishment submission | **Content and visual authority for the writing phase** |
| `Khaotic_answer_pages(1).pdf` | 10 | Earlier simpler playing screens with legible copy and data | Functional/text cross-check for play phase |
| `Khaotic_write_pages.pdf` | 10 | Earlier simpler submission mockups | Supplemental only; has conflicts noted below |

**Important conflicts:** The simpler `Khaotic_write_pages.pdf` uses its tenth page for **Punishment dare** and does not contain **On a Scale of 100**. The fuller `Khaotic_all_pages.pdf` explicitly has **On a Scale of 100 as game 10 of 10** and a separate **Placement Punishment** page labelled *not one of the 10*. Follow the latter structure. In the older file, **Here's the Answer…** and **Punchline** correspond to **What Is The Question?** and **Finish The Punchline** in the later art. `Khaotic_write_pages.pdf` also describes different example prompts. Use the latest matching art for the phase rather than treating every example as one continuous session.

## Full game/page map

| No. | Writing screen (11-page source) | Playing screen (10-page redesign) |
|---:|---|---|
| 1 | Confessions | Confessions |
| 2 | Most Likely To? | Most Likely To? |
| 3 | Group or Dare | Group or Dare |
| 4 | Would You Rather? | Would You Rather? |
| 5 | Never Have I Ever | Never Have I Ever |
| 6 | Two Truths And A Lie | Two Truths And A Lie |
| 7 | What Is The Question? | What Is The Question? |
| 8 | Finish The Punchline | Finish The Punchline |
| 9 | Boast And Roast | Boast And Roast |
| 10 | On A Scale Of 100 | On A Scale Of 100 |
| Extra | Placement Punishment (final writing prompt, outside the 10) | **Not depicted in redesigned answer PDF** |

## Visual system — playing phase (redesigned ten screens)

Reference art is portrait iPhone-shaped and targets a **single full-height mobile viewport**. In the PDF each page is about 423 × 752 PDF points. **Do not interpret these PDF points as CSS pixels; make a responsive implementation for the actual phone viewport and its safe areas.** The screen is compact and visually dense but does not have arbitrary extra cards or vertical scrolling in the supplied designs.

- **Backdrop:** warm light cream, approximately `#FCEBDA` in the redesigned PDF (there is natural antialiasing/variation); full bleed behind all elements.
- **Main ink/borders:** extremely dark purple, approximately `#210B38` (use a consistent very dark plum, not pure grey).
- **Primary purple:** vivid medium violet, approximately `#8A46CC`, sometimes purple gradients/highlights for selected items or banners.
- **Primary coral/red:** hot coral/pink, approximately `#F04B5D`; primary action buttons, vote/score accents, countdown badge, underlines.
- **Accent blue:** saturated medium azure, approximately `#278EE6`; alternating slanted title ribbons and lightning shapes.
- **Other accents:** purple, orange/yellow sparks, black-and-white cards/dice, very pale pink underlines. Purple + coral + blue are the main balance; cream is the dominant surface.
- **Typography:** heavy, friendly **rounded comic display letters**, often italic, with irregular character shapes. The large game headings have an ivory/white fill and **thick deep-purple outline with a low offset/shadow**, usually on a slightly tilted colored banner. Body/choice text uses a bold rounded sans-serif; small explanatory copy is regular sans-serif. Do **not** substitute tiny corporate dashboard labels or tech/sci-fi fonts. If exact fonts are unavailable, select visually close rounded display/body fonts without inventing new iconography.
- **Logo:** large, centered **KHAOTIC** wordmark near the top, with strong dark outline, off-white letters and playful internal motifs. The K incorporates a yellow lightning bolt; A resembles a red can with silver ring/halo; O is a purple spiral; a playing-card motif and yellow sparks appear near the last letters. It is distinctive artwork, not plain text. **Extract/reuse an approved logo asset if available; otherwise recreate it as a dedicated SVG/asset.** Do not screen-capture the entire UI as a substitute for implementing it.
- **Decorations:** sparse illustrated lightning bolts at corners (usually coral top-left, blue top-right, violet bottom-left, blue bottom-right), small purple impact strokes, squiggle line, playing cards, dice, megaphone or burst marks. These are deliberately positioned, not repeated as random emoji. Keep them behind the content so they never obscure a control.
- **Top system area:** iPhone status display with `9:41`, dynamic island, connectivity and battery shown in screenshots. These are **device/screenshot chrome**, not game UI; allow native OS status bar if running natively, or use minimal chrome for a browser preview. Maintain top safe-area spacing.
- **Shared top game metadata:** dark purple left pill reading `Round 4/5`, right coral/red pill reading `0:42` (white heavy text). This row sits beneath the logo, above game title. Values are sample state, not constants.
- **Game heading:** very large off-white, plum-outlined, often tilted type over a narrow irregular band. Title band color varies by page (purple, blue or coral). Each page has one thematic icon cluster near its heading, not an entirely different layout.
- **Instruction and prompt:** below heading, a short concise rule/explanation and then the primary prompt, in large bold plum text with pink highlighter under key words/lines or a coral swoosh underneath. Important inline words such as `Points` may use a purple pill label.
- **Options:** rows are full-width rounded rectangles or divider-separated rows. Idle state is cream/near-white surface with thick plum stroke and dark text. **Selected** state is rich purple fill, thick plum outline, bold white text, sometimes a white impact-spark at the right edge. Options have numbered or letter circular badges (dark plum idle, cream/light badge inside selected). Layout height can differ by question length.
- **Primary CTA:** wide and near full available width, with generous rounded rectangle corners, coral/red fill (slight gradient optional), thick plum outline and slight bottom shadow, very large bold white label. Most buttons have a decorative white burst on the left; some have a white right-facing arrow on the right. Keep labels exact by screen.
- **Bottom scoreboard:** thin dark plum horizontal divider, then a single compact row of player scores anchored above the bottom safe area. Reference shows `Brandon 0   Ava 0   Max 0   Zoe 0`. Player name in dark plum; numeric score coral. On some pages the leftmost name also appears coral; do not make this an essential scoring rule. In 10th screenshot, vertical dividers also appear. Keep the strip readable at narrow widths, without horizontal page overflow.
- **Bottom system area:** iPhone home indicator shown in source art. It is native chrome; respect bottom safe area if implementing in a browser/mobile shell.
- **Composition:** Logo → round/timer → game title → instruction → prompt → 1–4 interactive rows/control(s) → prominent CTA → scoreboard. Preserve vertical rhythm and alignment while adapting to a 390–430 px-wide phone. Avoid unnecessary navigation, extra headings, animations, dialogs, or cards.

### Suggested semantic design tokens (estimates, not measured pixel-perfect specs)

```css
:root {
  --k-cream: #FCEBDA;
  --k-ink: #210B38;
  --k-purple: #8A46CC;
  --k-coral: #F04B5D;
  --k-blue: #278EE6;
  --k-pink-highlight: #F5A6B5;
  --k-ivory: #FFF9EE;
}
```

Color values above are **approximated from the raster art**, not original design tokens. Match the source images visually before calling the recreation faithful.

## Visual system — writing/submission phase (11-page source)

This design differs from the redesign of the answer phase. It uses a softer cream (approximately `#F5E7D4`), more *editorial* flat banners/underline fields, and a compact stretched KHAOTIC logo at top.

- At top: centered large `KHAOTIC` logo. Below, small dark-purple chip `Prompt 1 of 4` on left and coral timer `1:42` on right (these are sample labels).
- Game title below on an angled/flat colored ribbon, varying blue/purple/coral. Thin coral all-caps stamped tag to its right, unique per game.
- Short explanatory rule appears under title; `points` frequently reversed in purple highlight chip.
- Large bold plum writing prompt with pink/purple underscore/highlight and coral opening quotation marks.
- One or more thin-line text entry fields with example content in italic/slanted body text; scale page instead contains 1–100 sliders.
- Large bottom coral rounded `Done` button with dark outline and white bold text. Tiny footer `N of 10 · all prompts share one screen and one 2:00 timer` (the final punishment page says `Not one of the 10`).
- Page 11, **Placement Punishment**, deliberately switches to a **dark plum background**, caution stripe graphic and coral/ivory accents. The other writing pages are warm cream.
- The source shows both `Prompt 1 of 4` **and** footer `1 of 10` on the same page; do not deduce number of rounds from that apparent illustration mismatch. Both should be data-driven and clarified when integrating a real game engine.

### Shared writing timer

The styled writing PDF explicitly states that all 10 standard prompts **share one 2:00 timer**, not 2 minutes per prompt. This is a critical functionality constraint. The sample timer `1:42` is the remaining shared time. Placement Punishment is outside the 10 but its page also displays `1:42`; the exact timer relationship at that final step is not independently specified.

## Game-by-game specification (exact visible examples and intended controls)

### 1. Confessions

**Writing page 1** (`Khaotic_all_pages.pdf` p. 1)
- Stamp: `ANONYMOUS`
- Rule: `Write an anonymous confession. Get points if nobody guesses it’s yours, and points for guessing others’.`
- Prompt: `What’s the pettiest thing you’ve ever done to get back at someone?`
- Text response sample: `I faked my own funeral to skip a wedding.`
- Control: one multiline/long-text entry; bottom `Done`.

**Playing page 1** (`Khaotic_All_10_Redesigned_Screens(1).pdf` p. 1)
- Title: `Confessions`
- Instruction: `Guess who wrote it. You can’t pick yourself.`
- Confession displayed: `“I faked my own funeral to skip a wedding.”`
- Candidate choices: `Ava`, `Max`, `Zoe` (Brandon/You excluded, as shown).
- Selected example: **Max** (purple full-width row).
- CTA: `Lock in guess`.
- Interaction: pick one other player and lock guess; writer identities are hidden before reveal. The screenshot does not show reveal UI or numerical reward amounts.

### 2. Most Likely To?

**Writing page 2**
- Stamp: `NO MERCY`
- Rule: `Finish the sentence, then rank everyone. Get points for matching the group.`
- Prompt starter: `Who is most likely to…`
- Example completion: `get arrested at a funeral`
- Label: `Your order, you included` and note `Rank all of you now, before the group’s order shows.`
- Example submitted rank: `1 Zoe`, `2 You`, `3 Ava`, `4 Max`.
- Controls: editable sentence completion plus an ordered list/ranking of all participants; `Done`.

**Playing page 2**
- Title: `Most Likely To?`
- Rule: `Group’s order vs yours. Points for matching.`
- Full prompt: `Who is most likely to… get arrested at a funeral?`
- This screenshot is a **result/comparison state**, not a new editable ranking step:
  - 1. `Zoe` — `group avg 1.3 · you ranked #2` — `+1`
  - 2. `You` — `group avg 2.0 · you ranked #1` — `+0` (purple highlighted row)
  - 3. `Ava` — `group avg 2.7 · you ranked #3` — `+2`
  - 4. `Max` — `group avg 4.0 · you ranked #4` — `+2`
- CTA: `Next`.
- Exact group-average calculation and per-position points algorithm **not defined** in images. Display these example results in mock mode, but do not invent a scoring formula.

### 3. Group or Dare

**Writing page 3**
- Stamp: `ALL IN OR NOT`
- Rule: `Strike a deal: your big dare for everyone’s small one. Up to 3 points.`
- Prompt: `Write your deal`
- Two entries: `I’ll do this…` → `Sing happy birthday to a stranger`; `…if everyone does this` → `Everyone hums along`.
- CTA: `Done`.

**Playing page 3**
- Rule: `Opt in for 1 point. Everyone in earns 3.`
- Prompt: `Ava will sing happy birthday to a stranger if everyone hums along.`
- Choice 1: `I’m in (+1)` — selected purple with check-circle.
- Choice 2: `I’m out (0)` — idle cream outlined with X-circle.
- Note: `Anyone out and nobody does the group dare, but Ava can still go solo for 3.`
- CTA: `Lock in`.
- Interaction: choose in/out, lock. The sample rule mentions points for participation and a solo option; it does **not** show the subsequent confirmation/evidence flow. Do not design one without approval.

### 4. Would You Rather?

**Writing page 4**
- Stamp: `LEAST WANTED WINS`
- Rule: `Write two options. Each faces someone else’s, and the fewer votes wins a point.`
- Prompt: `Would you rather…`
- Inputs: `A` = `never use your phone again`; `B` = `never be alone again`.
- CTA `Done`.

**Playing page 4**
- Rule: `Pick the one you’d rather do. The least-picked wins a point.`
- Prompt: `Would you rather…`
- Choices: `A never use your phone again` (selected purple), `B fight one horse-sized duck` (idle outlined), separated by decorative `OR`.
- CTA: `Lock in vote`.
- Note: playing B differs from writing B, consistent with write options competing against another player's option. Pairing algorithm not shown.

### 5. Never Have I Ever

**Writing page 5**
- Stamp: `NO LYING`
- Rule: `Write something you’ve never done. Get a point for everyone who has, and for each of theirs you’ve done.`
- Prompt: `Never have I ever…`
- Sample entry: `set off a fire alarm on purpose`.
- CTA `Done`.

**Playing page 5**
- Rule: `Be honest. Admit it for a point.`
- Prompt: `Never have I ever… set off a fire alarm on purpose.`
- Choice 1: `I have (+1)` (selected purple, check icon).
- Choice 2: `Never` (idle cream, X icon).
- CTA: `Lock in`.

### 6. Two Truths And A Lie

**Writing page 6**
- Stamp: `TRUST NO ONE`
- Rule: `Write two truths and one believable lie. Get a point for each person you fool, and for spotting others’ lies.`
- Prompt: `Write two truths and a lie`
- Inputs: `Truth 1` = `I’ve never broken a bone`; `Truth 2` = `I once won a pie-eating contest`; `The lie` = `I speak three languages`.
- CTA `Done`.

**Playing page 6**
- Rule: `Tap the lie.`
- Prompt: `Max’s three statements`
- Options: 1 `I’ve never broken a bone`; 2 `I once won a pie-eating contest`; 3 `I speak three languages`.
- Example selection: **option 2**, purple.
- CTA: `Lock in guess`.
- The writer labels statement 2 as a truth but play artwork depicts it selected as the guessed lie. **This is a sample selection, not the correct answer.** Do not hard-code it as truth or falsehood.

### 7. What Is The Question?

**Writing page 7**
- Stamp: `SAME FOR ALL`
- Rule: `Everyone gets the same answer. Write the funniest question for it. Top votes earn points.`
- Writing prompt: `Prompt is the answer, but what is the question?`
- Input: one creative question in response to a supplied answer, then `Done`.
- Supplemental earlier writing reference gives an example answer: `Because the tequila was free.`; the styled writing page uses placeholder text `Prompt` rather than a concrete answer.

**Playing page 7**
- Rule: `Rank your top 3. Points for the funniest. You can’t vote for your own.`
- Prominent prompt: `Prompt is the answer, but what is the question?`
- Example entries: 1 `Did you die?` (purple selected); 2 `What’s the first rule of group chat?`; 3 `What did you say when the bill came?`
- CTA: `Lock in vote`.
- **Open UI ambiguity:** text calls for ranking top 3, while art depicts only one selected full-width option. The remaining ranking sequence, if any, is not shown. Do not invent it; implement the visible state and mark the full ranking behavior for confirmation.

### 8. Finish The Punchline

**Writing page 8**
- Stamp: `FUNNIEST WINS`
- Rule: `Everyone gets the same setup. Write your punchline. Top votes earn points.`
- Setup: `I asked for a raise, and my boss pulled out…`
- Input label: `Your punchline`
- Sample answer: `a mirror and told me to be honest`.
- CTA `Done`.

**Playing page 8**
- Rule: `Rank your top 3. Points for the funniest.`
- Setup: `I asked for a raise, and my boss pulled out…`
- Options: 1 `a mirror and told me to be honest` (purple selected); 2 `a flamethrower`; 3 `my own resume`.
- CTA: `Lock in vote`.
- Full rank-3 interaction not shown (only one selection displayed). Preserve visual and avoid inventing the unshown steps.

### 9. Boast And Roast

**Writing page 9**
- Stamp: `BE ACCURATE`
- Rule: `The game picks who you boast about and who you roast. The group votes for the most accurate. Top votes earn points.`
- Prompt: `Boast about Ava. Roast Max.`
- Field 1 `Boast about Ava` = `Could talk a cat into a bath`.
- Field 2 `Roast Max` = `Has never once arrived on time`.
- CTA `Done`.

**Playing page 9**
- Rule: `Rank the most accurate. Points for the top 3.`
- Prompt: `Boast about Ava`
- Segmented toggle/tabs: `Boasts` selected (filled plum pill), `Roasts` unselected outlined pill.
- Choices: 1 `Could talk a cat into a bath` (purple selected); 2 `Always remembers your birthday`; 3 `Best driver in the group`.
- CTA: `Lock in vote`.
- Roasts tab content is **not shown** in the redesign; do not substitute the displayed boasts for roasts. Populate it from game data when available.

### 10. On A Scale Of 100

**Writing page 10**
- Stamp: `NO MIDDLE`
- Rule: `Rate every player from 1 to 100. The group votes whose number was most accurate. Top votes earn points.`
- Prompt: `How chaotic is…`
- Four 1–100 sliders with sample values: `Ava 72`, `Max 35`, `Zoe 90`, `You 50`.
- CTA `Done`.

**Playing page 10**
- Rule: `Pick the most accurate number. Points for the top 3.`
- Prompt: `How chaotic is Ava?`
- Slider-like visual of submitted ratings: `Max 70` (blue thumb), `Zoe 90` (purple thumb), `You 40` (coral thumb), each on plum horizontal track.
- Note under slider list: `Ava rated herself` (self-rating value not displayed in this screenshot).
- Bottom ballot choices: `Zoe’s 90` (idle) and `Max’s 70` (purple selected). The source only shows these two as choices despite also showing `You 40` as a slider value.
- CTA: `Lock in vote`.
- Sliders in this phase appear to represent **already submitted ratings**, not necessarily live editable controls. Treat them as read-only result displays unless gameplay requirements establish otherwise. Do not force all displayed slider contributors into the vote list; adhere to supplied data.

### Extra final writing prompt — Placement Punishment (not game #10)

**Writing page 11 only**
- Dark background with red-and-black striped caution divider, title `Placement Punishment`, stamp `NO ESCAPE`.
- Rule: `Write a punishment you’d hate to do. Everyone but the winner does one, picked in order of finish. Last place gets the winner’s pick.`
- Prompt: `Write a punishment for yourself`
- Example input: `Let the group read your last text out loud`.
- Bottom CTA: `Done`.
- Footer: `Not one of the 10 · all prompts share one screen and one 2:00 timer`.
- Distinguish this final submission from the simpler older PDF's page-10 label `Punishment dare`/`Goes on the end-of-game list.` The later full writing reference supersedes it.
- There is **no supplied redesigned play/result screen for placement or punishment execution**.

## Sample game state from visible artwork

Use these exact names and sample values only as placeholders when demonstrating the rebuilt screens:

```json
{
  "players": ["Brandon", "Ava", "Max", "Zoe"],
  "selfDisplayName": "You",
  "writing": { "remainingSeconds": 102, "totalSharedSeconds": 120 },
  "playing": {
    "round": 4,
    "totalRounds": 5,
    "remainingSeconds": 42,
    "scores": { "Brandon": 0, "Ava": 0, "Max": 0, "Zoe": 0 }
  },
  "playSelectedExamples": {
    "confessions": "Max",
    "mostLikelyTo": "You (comparison row, not a fresh vote)",
    "groupOrDare": "in",
    "wouldYouRather": "A",
    "neverHaveIEver": "have",
    "twoTruthsAndALie": 2,
    "whatIsTheQuestion": 1,
    "finishThePunchline": 1,
    "boastAndRoast": { "tab": "Boasts", "option": 1 },
    "onAScaleOf100": "Max's 70"
  }
}
```

The PDFs are examples, **not a complete coherent data snapshot**: writing examples, game options, a selected guess, and scoring previews sometimes differ. Keep examples as separate screen fixtures rather than deriving one from another and creating artificial contradictions.

## Component implementation outline (existing project tech stack only)

1. `KhaoticGameShell`: background, viewport/safe-area layout, non-interactive bolt/burst artwork, content spacing.
2. `KhaoticLogo`: dedicated image/SVG asset, same logo consistently positioned.
3. `PhaseMeta`: writing `Prompt X of Y` and `1:42`, or playing `Round 4/5` and `0:42`.
4. `GameHeading`: stylized outlined title + angled colored band + appropriate small card/dice/etc motif.
5. `RuleText` and `QuestionText`: supports emphasized underlines and `Points` pill where the source uses them.
6. `WritingField`, `WritingPair`, `WritingRanking`, `RatingSlider`: entry-specific writing controls.
7. `ChoiceGroup`: outlined vs selected purple rows, number/letter/avatar badges, exclusive selection where depicted.
8. `ResultRanking`: read-only group order/averages/awarded-points rows for Most Likely To.
9. `VoteTabs`: `Boasts` / `Roasts` state.
10. `PrimaryAction`: `Done`, `Next`, `Lock in`, `Lock in guess`, or `Lock in vote` depending on page.
11. `ScoreStrip`: player names and live/fixture scores above bottom safe area.

Use a **data-driven definition for each of the 10 game types**, not 10 copies of the entire shell. The 11th writing-only punishment page can be a distinct special-case view due to its unique dark design.

State needed for a functional local preview: active phase (`writing`/`playing`), active game index 1–10, current participant, writing responses, choice selection, vote/rank ordering (where actually specified), round labels, countdown values, and scores. Bind all displayed names/text/values to state or fixture data. Do not invent networking, matchmaking, AI, payment or authentication.

## Explicit behavioral constraints and unknowns

**Grounded by supplied visuals/content:**

- Ten standard game types, plus a separate placement-punishment submission.
- The writing phase says all ten prompts share one two-minute timer.
- Playing screens show round `4/5`, 42 seconds remaining, and a persistent four-person scoreboard.
- Confessions forbids choosing your own submission.
- Most Likely To has a writer ranking of all players and a later comparison/results page.
- Group or Dare has an in/out opt-in and a conditional solo option.
- Would You Rather selects one option, with least-picked answer described as winning a point.
- Never Have I Ever records `I have` vs `Never`.
- Two Truths And A Lie selects one statement as presumed lie.
- What Is The Question and Punchline ask for top-3 rankings, though only one selected item is depicted.
- Boast And Roast has both Boasts and Roasts, with only the Boasts play tab illustrated.
- On A Scale is 1–100 during writing and displays submitted scores during voting.
- Placement Punishment is outside the ten games and has stated order-of-finish rules.

**Not specified by screenshots — DO NOT silently invent:**

- How many writing prompt sets/rounds must be played, despite the sample `Prompt 1 of 4` and `Round 4/5` chips.
- Timer handling at zero, pause, navigation, or the end-of-writing punishment step.
- Exactly how users move from all-player submissions to the next person, whether the device is shared or multiple devices are connected, and whether votes are simultaneous.
- Actual scoring formulas for top-3 rankings, Most Likely To average comparisons, tie handling, round totals, penalties, and correct-guess rewards (beyond the rules explicitly described).
- Whether top-3 voting is sequential selection, drag-and-drop, or multiple ballots.
- Reveal/result interfaces not contained in the ten playing screenshots.
- Full content of the Roasts tab, player self-rating display, final game leaderboard, punishment assignment/fulfillment UI.
- The web/native framework, persistence layer, networking model, API contracts, asset licensing, or back-end requirements.

For an accurate screen rebuild, **make the pictured controls functional locally**, preserve the shown content/state, and isolate unresolved game rules behind clearly marked TODOs instead of claiming they are implemented.

## Acceptance checklist for Codex

- [ ] All **10 named game types** exist in order, each with a writing and playing view matching the supplied references.
- [ ] The extra dark-themed **Placement Punishment** writing view exists separately and is never counted as game 10.
- [ ] Playing pages have the KHAOTIC illustrated logo, warm cream/purple/coral/blue design, outlined comic titles, matching icons, pill metadata, selected purple options, coral CTA and fixed scoreboard.
- [ ] Writing pages retain the 11-page source's title treatment, labels, prompt examples, entry styles and `Done` CTA; they are not incorrectly rebuilt as gameplay-vote pages.
- [ ] Every visible prompt, option, number, rule line and button caption can be reproduced from the per-screen details above.
- [ ] Tapping/selecting choices changes the highlighted row; changing writing entries preserves typed values locally; `Done`/`Next`/`Lock in` advances only in the implemented preview flow.
- [ ] Confessions excludes self; Most Likely To comparison displays the exact sample `group avg` and `+points` values; On A Scale visual displays 70/90/40 and the selected vote from the example.
- [ ] Timers, rounds, scores and player names are data-driven, not hard-coded in the rendering component.
- [ ] Content fits typical iPhone widths with correct safe-area insets and no overlapping CTA/scoreboard, unwanted horizontal scroll, or text truncation.
- [ ] No extra pages, features, redesigns, deployment, backend configuration, speculative scoring, or unrelated code changes.

## One-paragraph instruction to paste into Codex

> Rebuild only the KHAOTIC writing and playing screens from the four attached PDFs, using this handoff as an index. Treat `Khaotic_All_10_Redesigned_Screens(1).pdf` as the visual truth for all ten playing screens and `Khaotic_all_pages.pdf` as the visual/content truth for ten timed writing screens plus the distinct Placement Punishment screen. Match logo, palette, comic type treatment, input/voting controls, state highlights, timer/round pills, bottom scoreboard, button labels, and exact sample prompts. Preserve the existing project tech stack and keep everything local; do not deploy or integrate services. Implement actual local input/selection behavior, not a flat screenshot; make screens data-driven and responsive to a phone viewport. The shared writing timer is 2:00 total across all ten prompts. Where scoring or unseen transitions are not documented, add TODOs instead of inventing mechanics. Do not alter any unrelated application code.
