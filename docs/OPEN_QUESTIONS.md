# Deliberately unresolved

These items are absent or ambiguous in the supplied reference inventory. They are intentionally not implemented as production rules.

1. **Top-three voting:** What Is The Question?, Finish The Punchline, and Boast And Roast mention ranking but illustrate one selected row. The preview reproduces exclusive selection only. TODO: define ranking sequence, ballot structure, self-entry exclusion from real author IDs, and scoring before adding a ranking engine.
2. **Scores and reveals:** No scoring algorithm, reward amounts for guesses, tie resolution, author reveals, new result screens, or score mutations are invented. Most Likely To displays the exact group-average and awarded-points fixtures. TODO: supply real scoring contracts and result designs.
3. **Timer lifecycle:** The production response to zero, navigation, disconnection, pause, and the punishment timer relationship is unspecified. The shared writing preview clock never resets between prompts. TODO: confirm authoritative timer rules before implementing a game session.
4. **Prompt and round counts:** The writing `Prompt 1 of 4`, footer `N of 10`, and playing `Round 4/5` are separate sample values. TODO: define the actual schedule instead of inferring a coherent session from them.
5. **Roasts:** No playing ballot is supplied. Empty state and disabled CTA are intentional. TODO: supply roast entries and targets; do not reuse boasts.
6. **On A Scale:** Submitted ratings 70/90/40 are read-only. Only Zoe’s 90 and Max’s 70 are candidates. Ava’s self-rating is not shown. TODO: provide complete eligibility and self-rating data without inferring it from contributor names.
7. **Group or Dare:** Only opt-in/out and lock are shown. TODO: define follow-up solo choice, completion confirmation, and scoring with approved screens.
8. **Punishments:** Only the separate dark writing screen is included. TODO: supply final standings, assignment, execution, and fulfillment designs if they become part of a later scope.
9. **Missing visual sources:** The four PDFs and old HTML are not in the attachment set. TODO: compare the implementation against the actual PDFs when provided. Current visual treatment is based on the written descriptions and approved supplied wordmark.

## Multiplayer extension (v1.1)

The owner subsequently authorized multiplayer. A real Node/SQLite backend, room codes, per-player room tokens, authenticated live updates, shared deadlines, submissions, votes, and synchronized scores now exist. This was added without changing any external project or publishing the app. `README.md` records the operational choices for local same-Wi-Fi play.

The original screen viewer remains unchanged in behavior. In live mode, the host facilitates unknown scoring awards. Most Likely To uses one fixed common completion so actual rankings can be compared coherently. Top-three games retain the pictured single selection and do not claim a completed ranking engine. Boast/Roast content now comes from room submissions. Timer expiry, host controls, persistence, reconnect behavior, and host transfer are explicitly documented implementation choices for the multiplayer test build.

Wheel games, Mystery Round, tomatoes, matchmaking, AI, analytics, final punishment assignment/fulfillment, and public hosting remain outside this extension.

## Hosted extension (v1.2)

The owner then explicitly requested GitHub and Vercel deployment. The hosted adapter is implemented and tested against a dedicated Supabase project, preserving the same game-rule limitations above. Online updates use short authorized snapshot requests so rooms survive independent Vercel function instances. The local SSE/SQLite option remains available. Publishing the source repository and deploying the website are separate account actions; the implementation alone does not establish that either action has completed.
