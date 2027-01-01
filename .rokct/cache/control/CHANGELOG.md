# Changelog

## Unreleased

* Errors: on a computer the open one stands in the page's third part, as wide as the person drags it, and can be hidden
  (Ray 2027-01-01: "maybe intoduce adjustable planes", "with hide side bars?"). Needs agent_sdk 1.59.0 of the web part;
  with an older one it stands beside the list as before. What is left with each supplier stands beside the home.
* The platform's pages in the Sticks app's own design (Ray 2027-01-01:
  "should use design language of sticks app"): the app's colours, type sizes,
  cards, tabs and pills. Errors' tabs show an icon and a count, the name only
  on the open one on a phone, no 0. Needs agent_sdk 1.55.0 of the web part.
* The platform's pages in the new look (Ray 2026-12-23: "do moden ui ux";
  2026-12-24: "Renders are fine", "Start now"). Errors: each one is named in
  plain words ("Payments: no answer in time"), and opens beside the list, on
  a phone over it, with a way to the next one; the list never moves. All, New
  and Seen, and a search. Marked as seen, it changes at once. Home: plans paid
  this month is one of the figures, the suppliers share one card, and the menu
  shows how many errors are new. Feature switches is one table, Fleet has the
  same head and cards. Needs the agent_sdk of the same day.
* Errors: opening a second error broke the page in newer browsers (Ray
  2026-12-24: "click error it open then i click another and it breaks").
  Their scroll call answers with a promise, and React called it as the
  clean-up of the details that closed. The effect hands nothing back now.
* Fleet and Errors read the hub's stored times on the server's clock, not two
  hours early (queue item 550): in South Africa every healthy server would have
  shown red, its last sign of life read as two hours old. Needs base_sdk 1.84.0.
* The hub's pages are for usesticks.com (Ray 2026-12-22: "usesticks.com is
  frontend", "It's not only for me though it's for me and tenants"). A
  `sticks` block replaces the `rokctapp` one, which no site composes since
  rokct.ai became the corporate site: Fleet, Feature switches and Errors, one
  menu line each in agent_sdk's panel.
* Nothing under `/handson/control` opens for a business, also not by typing
  its address (`layout.ts`), and each action asks the same question
  (auth_sdk `platform-staff.ts`): signed in at the platform itself, not only a
  System Manager, which a business's own administrator is too.
* `app/services/control/base.ts` is this SDK's own now, over base_sdk's
  gateway, with the person's own sign-in and only at the platform's address.
* Fleet no longer shows its example servers when the hub does not answer. It
  shows none and says so. The hub's own docker, which never beats, is no longer
  shown in red, and the page opens with the same heading as the others.
* Feature switches opens again, with Operator mode on it.
* The platform's part of the signed-in home (queue item 480; Ray 2026-12-22:
  "Build it"): businesses, errors in 24 hours and servers running, a server
  that is down or a new error when no Stick asks anything, and what is left
  with each supplier (`app/handson/control/home-part.tsx`). Phone numbers come
  from telephony_sdk's `control:phone_stock`. Anthropic gives no balance to
  read, so a person types it in and what Claude models cost since comes off.
  Where nothing says what businesses can still use, no "Enough" is claimed.
  The menu lines lose their `hint`: the home with a card per page is gone.
* The platform's home also shows what customers paid for their plans, this month
  and in the months before, less what was given back (queue item 481).
* The phone numbers card no longer calls an empty list "Enough" (Ray 2026-12-23:
  "it is not seeing lines"): it says that numbers come in from PortaOne once
  that is connected.
* Errors, Fleet and Feature switches opened again show their last answer at once,
  while the newest is on its way (Ray 2026-12-23: "opening each page kinda slow").
* Errors: an error's details open right under its row, and a second press closes
  them. They opened under the whole list, out of sight (Ray 2026-12-23: "opens at
  bottom of list"). Errors and Feature switches shimmer until the first answer;
  Errors said "No errors. All quiet." before it had asked. Fleet's two reads go
  side by side (Ray 2026-12-23: "opening each page kinda slow").
* What Anthropic really charged comes off the typed balance, once the hub can
  read it, and then what the Sticks used; a line says which count it is and up
  to which day (Ray 2026-12-23: "Yes, build it").
* Built by Claude Duet.

## 1.9.0

* Hub feature switches screen (Ray 2026-11-22; layout approved on the render, hub Sticks theme). `/handson/control/feature-switches` shows the Sticks features (plugin building, plugins for unsupported services, voice calls, hands-on view) per plan with a switch each, and a Tenant overrides tab to set one tenant On, Off or back to its plan; the overrides list shows each one against its plan. Cmds: `control:get_feature_switches`, `control:set_plan_feature`, `control:set_tenant_feature` (agent#687, System Manager only). Drawn with agent_sdk's hub theme (`components/custom/hub/hub-theme`, agent_sdk >= 1.29.0). Afrikaans phrase book `app/lib/i18n/sdk/control.json`; tour fragment `control-feature-switches`. Sidebar entry in the shell's `app/handson/layout.tsx` controlItems.

## 1.8.0

* Move rollback on the board (hubs gap item 11, spec 7.3). The **Moves**
  card has a **Rollback** button on a switched move while its old site is
  kept (until `red_kept_until`). It sends `control:move_rollback` with
  `move_job` and a required reason. The card shows the rollback window, the
  rollback reason and why a rollback attempt stopped; the new states
  `rolling_back` (amber) and `rolled_back` (red) get their own pills. Demo
  fixture `MOVE-DEMO-3` is a switched move into `tenant-a71q`, and the
  moves tour step mentions rollback.

## 1.7.0

* Finish the fleet board (hubs gap item 10). New staff actions, each a
  `control:` cmd through `/api/v1/method/rokct.platform.api` with a confirm
  dialog:
  * Restore (`control:docker_restore`): for an Archived docker by
    `docker_id`, or for an Archived site by `subscription`, with an optional
    reason.
  * Remove an Archived site (`control:lifecycle_remove`, reason required).
  * Moves: plan from a site (`control:move_plan`: optional target docker,
    quiet hours, new dedicated docker), and postpone or abort from the new
    **Moves** card (`control:move_postpone`, `control:move_abort`).
  * Enrolment tokens for a docker (`control:hub_issue_enrolment_token`, by
    docker or by server and docker type) and a server agent
    (`control:server_issue_enrolment_token`), shown once with a copy button.
  * Key rotation for a docker (`control:hub_rotate_key`) and a server agent
    (`control:server_rotate_key`).
* New read-only views: **Servers and agents** on the board (Server Agent) and
  **Company links** on the docker detail (Company Link, with per-side acked
  revision and ack errors), plus the **Moves** card. They read the new
  fleet staff cmds `control:server_agent_list`, `control:company_link_list`
  and `control:move_list` (with `docker_id`); every board read is a
  `control:` cmd. A failed read shows on its card only.
* The board shows the new `control:fleet_board` fields: per docker `drift`,
  `drift_sites`, `red_alert_at` and the outside probe (`last_probe_at`,
  `last_probe_status`, `last_probe_ok`); per server the `drift` count. The
  docker detail adds a red alert banner and a drift banner.
* Fix: docker stop and start sent `docker`; the hub cmds take `docker_id`.
  The per-site actions now send the Company Subscription name
  (`subscription` from `control:fleet_docker`, fleet 1.8.0) instead of the
  site name.
* Demo fixtures cover all of it (an Archived docker and an Archived site, a
  red docker with a failed probe, drift, three server agents, links and
  moves). Two tour steps (`fleet_servers`, `fleet_moves`) and the guide are
  updated. Removed the stale `control:docker_set_state` comment.

## 1.6.1

* First release of the control Next.js layer (`control_sdk`). The fleet board
  from RokctAI_frontend#204 (and the formatting pass in #205) moves here
  unchanged, as templates at their shell paths under persona `rokctapp`:
  * `app/handson/control/fleet/` - `page.tsx`, `[docker]/page.tsx`,
    `fleet-ui.tsx`, `fleet-actions-ui.tsx`
  * `app/actions/handson/control/fleet/` - `fleet.ts`, `fleet-actions.ts`
  * `app/services/control/fleet.ts`, `app/services/control/fleet-actions.ts`
  * `app/lib/fleet/` - `types.ts`, `demo.ts` (fixtures for `ROKCT_DEMO_DATA=1`)
  * `docs/guides/control-fleet-board.md`
  * `tour/fragments/control-fleet.tour.yaml`
* The Fleet sidebar entry (`app/handson/layout.tsx`) and the control dashboard
  tile (`app/handson/control/page.tsx`) stay in the shell, which owns both
  files and has no SDK marker in them.
* Requires the host's `app/services/control/base.ts`, `app/lib/role_constants.ts`,
  auth_sdk's `app/(auth)/auth.ts` and the shadcn UI primitives listed in the
  manifest.
