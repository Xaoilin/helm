# Risk-Matched Test Portfolio

Sabah One uses a small portfolio selected by consequence and boundary fidelity, not test count or coverage percentage. KAN-252 replaced the previous authored test tree atomically: the released candidate must always contain the unit, real-database, and assembled-browser layers described here.

## Gates

- `npm run agent:fast` is the focused developer gate. It runs policy first, then only the lint, type, unit, or browser checks implied by the changed files.
- Use CI's Node 22 for local validation and pre-push hooks. Check `node --version` before the first full gate. Node 26 can fail shared Web Storage setup before product assertions, even after a package-runner request for Node 22 if the host binary remains on PATH.
- `npm run check` is the complete local web gate. After policy passes, lint, typecheck, unit tests, web build, and blocking browser tests run as one timed group.
- The installed `.githooks/pre-push` runs that complete gate on every push. After focused checks, use the push hook as the single complete local gate; running `npm run check` immediately before the same push duplicates it. Wait for the push to finish successfully before creating a pull request.
- `npm run test:database` is the complete local database boundary. It starts from the historical migration boundary, applies the authoritative migration chain, and exercises the account/RLS, revision, legacy, and Vault contracts against Postgres.
- GitHub Actions is the release authority. The stable aggregate checks remain `agent-policy`, `database`, `lint`, `typecheck`, `unit`, `e2e`, `build`, and `codex-review`. The risk-matched unit and browser portfolios each run once; exact-tree receipt verification remains unchanged.

The focused and complete gates are intentionally different claims. A green focused gate does not prove the complete web candidate, and a green mocked/unit check does not prove Postgres, browser, deployment, or live behavior.

## Risk To Check Map

| Consequence protected | Cheapest faithful check | What it proves | What it does not prove |
| --- | --- | --- | --- |
| Signed-in data must fail closed | Focused auth-session checks plus the browser sign-in gate | Shared providers and writes remain unavailable without a valid online account session. | Hosted auth expiry, reconnect timing, or production availability. |
| Accounts and approvals must not cross | Transactional local Postgres contract | Secret RLS ownership and idempotent mutation identity, per-domain agent OAuth approvals, and the retired record store staying retired. | Current remote schema identity; that is release/deployment evidence. |
| Scheduled job updates stay within the approved account | Approval SQL contract, actual MCP SDK runtime checks, consent browser journeys, and a synthetic hosted OAuth fixture | Separate domain approval, application/history persistence, retries, stale editor protection and revocation. The hosted fixture accepts JSON and SSE replies and matches the requested JSON-RPC ID. | Recruiting source truth or the user's own connector approval; those require source reconciliation and authenticated account readback. |
| Product usage must be rich without collecting private content | Pure queue/sanitizer tests plus transactional local Postgres contracts | Typed session/navigation/action/outcome/error/performance events, metadata minimisation, batching failure isolation, duplicate suppression, owner-only RLS, direct-write denial, no anonymous access, and non-destructive rollback. | Whether every future feature emits the ideal taxonomy or whether product recommendations are useful; those require later instrumentation and the Activity viewer. |
| Calendar identity remains account -> source -> event | Focused domain/provider identity examples | Account-scoped source keys and event identity cannot collapse across providers. | Live Google OAuth or provider sync. |
| Prayer dates, deadlines, and reminders use schedule time | Pure policy checks with explicit instants and fake time, plus one browser prayer state | Timetable validation, IANA conversion, exclusive deadlines, overnight Isha, reminder expiry, and visible schedule rendering. | Closed-page delivery, browser throttling, or third-party timetable availability. |
| Settings remain correctly partitioned and persistent | Codec/context checks plus a reload journey | Shared versus device-only fields round-trip through the intended record boundary and a visible choice survives reload. | Remote write acknowledgement for every setting. |
| Core navigation and one user journey remain usable | Small assembled browser portfolio | Boot, Night Compass, navigation, one shared mutation/reload, prayer state, and settings persistence work together in headless Firefox. | Every surface, responsive width, accessibility mode, or integration. |
| Mobile form controls must stay visible and operable | Populated responsive geometry and focused phone editor checks in Firefox | Separate field and action bounds, native keyboard focus and wheel movement, focus restoration, button target size, selection and text contrast. The short-height and doubled CSS text cases attach screenshots to the result. | Pixel baselines, native phone keyboards, platform text settings or other browser engines. |
| Build and release policy remains fail closed | `agent-policy`, web build, stable CI jobs, and exact-tree receipt checks | The hosted-web pipeline keeps every required aggregate gate and promotes only the tested tree. | A live release until deployment and browser version checks pass. |

## Determinism Rules

- Use explicit UTC instants and named IANA zones; never depend on the host time zone.
- Use fake clocks for timer-driven unit behavior and Playwright clock control for assembled time behavior.
- Isolate storage, routes, ports, users, and database rows per check. Database assertions use transactions and rollback where possible.
- Synchronize on an observable state. Arbitrary sleeps, `page.waitForTimeout`, assertion-only retries, and CI-only retry dependence are forbidden.
- Keep doubles purposeful and retain a real Postgres or browser check where simulation would hide the consequential boundary.
- Failures must identify the violated contract and relevant identity rather than only reporting an implementation call count.

## Replacement And Timing Receipt

Baseline tree `ef9e20abe66113331c42de731b2d0d0e100f36b3` contained 128 authored files: 106 under `src/test`, 17 under `e2e`, and 5 under `supabase/tests`.

Three same-host warm `npm run check` attempts were measured before replacement. One passed in 36.02 seconds; two failed in unrelated browser cases after 33.84 and 34.41 seconds. Because the old portfolio could not provide three successful comparable samples, KAN-252 uses the accepted v0.2.110 local receipt of 35.2 seconds as its labelled historical comparison, as allowed by the ticket.

The candidate contains 19 authored files: 9 under `src/test`, 5 under `e2e`, and 5 under `supabase/tests`. The warm replacement samples before the final complete gate were:

| Boundary | Three successful samples | Median |
| --- | --- | --- |
| Unit | 1.09s, 1.11s, 1.09s | 1.09s |
| Browser E2E | 7.3s, 7.3s, 7.2s | 7.3s |
| Database, engine already warm | 54.38s, 50.33s, 49.95s | 50.33s |
| `agent:fast` | 7.58s, 7.62s, 7.58s | 7.58s |
| Complete `npm run check` | 11.87s, 11.93s, 11.91s | 11.91s |

The unit, E2E, and database gates were also run with deliberate representative faults. Workflow operations `4690e698-a7af-44bc-a1f3-e4b24bc38687`, `e756979f-39ae-412a-af33-73d1185eef13`, and `bf674255-54cd-440d-8470-63c3805eff8e` each rejected its broken check; every probe was then removed or restored before the candidate was frozen.

The complete-gate median is 66.2% faster than the labelled historical 35.2-second receipt, exceeding the 30% ticket threshold. The accepted source CI elapsed time remains a release receipt and is recorded only after the exact candidate run exists.

Source run `33232846749` passed every required gate but was rejected as the timing receipt: its 147-second elapsed time was only 0.7% below the 148-second baseline. The measured critical path was the database job: 62 seconds starting its isolated Supabase stack and 42 seconds verifying the portfolio. The database runner therefore preserves its final reset locally but omits that redundant cleanup in ephemeral CI, where the job environment is discarded.

## Known Unproven Behavior

This portfolio does not claim exhaustive surface coverage, every responsive or accessibility state, live Google/OpenAI/AlAdhan availability, browser notification delivery after the page closes, production-scale concurrency, or usability outside the recorded browser journey. Those claims require their own boundary evidence.
