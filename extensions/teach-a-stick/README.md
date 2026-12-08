# Teach a Stick (Chrome extension)

Show a Stick a task once in your browser. The extension records each step as text from the
page itself (the element's label, role, form or section, and a locator with fallbacks), and
hands the steps to the Stick, which writes a checklist skill, asks about anything unclear and
does a supervised trial run.

- **No video.** Steps are text. A small screen crop is taken only when an element has no
  readable name, plus one image at key steps such as a form submit.
- **Never captured:** passwords, card numbers, PINs, one-time codes and similar fields
  (`lib/describe.js` `isSensitive`). Their steps say "your private value (not recorded)".
- **Replay order** for the Stick: `locator.byLabel` (role + name), then `testId`, then
  `byFormPosition`, then `css`, then the image crop.

## Stick contract (server side: RokctAI/sticks-server#199)
The Sticks app shows a teach link per Stick: `https://<engine>/teach/<stickId>?t=<token>` (the engine may sit under a path such as `/sticks-engine`).
- `GET  /teach/<stickId>` with `Authorization: Bearer <token>` answers `{ "name": "Thandi" }`.
- `POST /teach/<stickId>/lessons` takes `{ version: 1, startedAt, endedAt, steps: [...] }`.
The token is the Stick's own; the extension never sends the person's login.

## Status
- Teaching (recording, privacy filters, delivery): built.
- Popup screens: approved by Ray (2026-12-04).
- Acting in the user's signed-in browser: a later step, not decided.
- Download entry on the Sticks site: RokctAI/agent#918 (shows Coming soon until the Web Store link is set).

## Try it
`chrome://extensions` → Developer mode → Load unpacked → this folder.
Tests: `NODE_PATH=$(npm root -g) node tests/describe.test.js`
