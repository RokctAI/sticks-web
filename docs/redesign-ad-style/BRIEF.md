# Brief: usesticks.com home page in the WhatsApp-ad style

Ray approved the look of this design on 2026-12-08: the renders in this folder are the target, in light mode.
Build it as the real Sticks landing page.

## Where the code lives
- The page is not written in this repo. It comes from the agent SDK template in **RokctAI/agent**:
  `agent/nextjs/templates/sticks/components/custom/landing/`
  (`sticks-landing.tsx`, `sticks-landing-config.ts` for every word, `sticks-landing.client.tsx`, `sticks-landing.css`, `sticks-art.tsx`).
- This repo (sticks-web) pins that SDK (`agent_sdk`, see the last commit "re-pin agent_sdk 1.34.0").
  So: change the template in RokctAI/agent, bump the agent_sdk version and its CHANGELOG, then re-pin it here.
- Read every `AGENTS.md` from the folder you edit up to the repo root first.

## Look (copy from the renders, not from memory)
- `home-desktop-light.png` (1440 wide) and `home-phone-light.png` (390 wide).
- `web_landing.dart` is the Flutter widget the renders were drawn from. Use it as the exact spec for sizes, spacing, colours and copy.
- Each section is one ad frame: a full-width flat colour block, one big line, one small line and a real Stick.
- Colours: paper `#F6F5F2`, ink `#1C1C1C`, ink2 `#45423C`, working green `#3A8F5C`, waiting yellow `#E0A21B`, alert red `#D6453D`.
- Type: headlines in Montserrat Black (900, tight, letter-spacing about -1px). Body text in Nunito Bold. Both are already in the template's fonts.
- Sticks: the line-art Stick figures (`sticks-art.tsx` / the app's stick_figure). Never a photo, never a mascot drawing of another kind.

## Sections, in order
1. **Header (paper):** "Sticks" wordmark. Nav: What a Stick does, Asks, How it works. A language toggle (Ray 2026-12-08: required) next to a black "Get the app" pill. Reuse the site's existing language switch and its default-language behaviour (see the "Fix Sticks landing app link and language default" work, agent #1015 / zones #220). On phone, the toggle stays in the header beside Get the app. It is not drawn in the renders yet.
2. **Hero (paper):** "AI team members for your business." Small line: "They do the work. They ask you first." Buttons: Download for Android (green), Download for Windows (outlined). Under them: "Free on Android phones and Windows PCs." On the right, instead of the single Stick in the render: **the splash scene** (Ray 2026-12-08). It is the app's splash and login scene: Sticks fighting for the spot, no two holding the same prop, and a knocked coffee dripping down the page. The Flutter source is in RokctAI/agent at `agent/dart/lib/src/sticks/presentation/login_hero.dart` and `splash.dart` (drawn through base_sdk SplashArt). Port it to the web, SVG or canvas, in the ad colours. It plays once on load: the Sticks jostle, the coffee tips and drips. Then it **settles**, and the drip stops with the stain left on the page, within about 2 seconds, so the portfolio shot check sees a still first screen. With reduced motion, show the settled frame.
3. **Pain (red):** "Still doing it all yourself?" Small line: "Invoices at midnight. Tenders on Sunday. Missed calls all week." A worried Stick with a laptop.
4. **Asks (green):** "Your Stick asks first." Small line: "A new tender, an email, a call. Nothing goes out until you say yes." A white card: NEW TENDER / Office cleaning services / Gauteng · Closes 15 January / Decline / Accept.
5. **Roles (yellow):** "Hire for the job." Small line: "Pick a role, give it a name. It starts its shift." Six white cards, each with its own Stick: Secretary, Tenders officer, Accounts clerk, Sales rep, Marketing, Operations (one-line duties as in the render).
6. **How it works (paper):** "Three steps." 1 Get the app, 2 Hire a Stick, 3 Answer the asks.
7. **End card (ink):** "Wait... what else can a Stick do?" big and centred, with the stickers pasted on top of it (the list and colours are in `web_landing.dart` / `_stickers`), "And more..." last and in red. Then "One plan. As many Sticks as you need." and the two download buttons again.
8. **Footer (ink):** "© 2026 Sticks" on the left, "usesticks.com" on the right.

## Behaviour that must not change
- Every download goes through this site's own `/download/android` and `/download/windows` routes. Never link GitHub directly.
- The header "Get the app" picks the right download for the visitor's device: Android gets the APK, Windows gets the installer (agent #1015, sticks-web #27).
- When there is no release yet, keep today's "Coming soon" handling.
- Keep the i18n `tx()` wrapping on every visible string, and keep all copy in `sticks-landing-config.ts`.
- Keep a working dark theme, but the light theme is the one approved.

## Animation
- End card: when it scrolls into view, the question shows alone first. Then the stickers pop on one by one (scale 1.6 down to 1, slight random tilt) into fixed spots, in a shuffled order with "And more..." last. Then the line and the buttons fade in. It plays once.
- With `prefers-reduced-motion`, show the finished card straight away.
- Section text can slide in lightly on scroll, like the ads. Nothing loops.

## Brand rules (hard)
- Never "by ROKCT", "made by ROKCT" or "Sticks OS" anywhere, including the footer. The old footer said "Built with ♥ by ROKCT". Remove that.
- A Stick is never called a bot. Never name the AI engine behind it.
- Never price "per Stick". One plan gives as many Sticks as you need, sharing one credit pool.

## Feature show-off: keep it (Ray 2026-12-08)
Keep the current page's feature sections, restyled as ad frames (flat colour block, big line, small line, Stick), placed between "Hire for the job" and "Three steps":
- **The live feed** (ticker of what each Stick is doing, Waiting on you / Message for you / Stick to Stick pills). Keep it live and animated.
- **Try an ask** (the Send / Edit / Don't send card with its outcomes). Keep it interactive.
- **Between Sticks** (Stick to Stick, Stick to you, never Stick as you).
- **Inside the app** (the real app screen gallery, light and dark captures, swipeable).
- **The house rule** (Never speaks as you, Never uses your account, Nothing goes out until you say yes).
Keep their copy from `sticks-landing-config.ts`. Only the look changes. The crowd picture may go.

## Portfolio showcase (CORTEX): keep it working (Ray 2026-12-08)
This site is also shown in the studio portfolio (Cortex). That depends on:
- `.rokct/showcase.json`: update its `tagline` to the new hero line ("AI team members for your business.") and keep `features` true to what the page shows. Keep `name`, `url`, `repo`, `rank`, `shots` and `apps`.
- `.github/workflows/site-shots.yml`: on every push to main it photographs the first screen at 1440 and 390 wide, light and dark, and publishes to the `site-shots` branch only if a health gate passes. The new page must pass it: HTTP 200, no console errors, a `<main>` landmark, a hero heading in the first screen, and **a first screen that holds still** (every CSS animation settled). So no looping or late animation above the fold. The hero may slide in once and settle quickly.
- `.rokct/features/*.png` (the feature shots, e.g. the ask cards): re-shoot them in the new style if the sections they show changed.
- The first screen is what the portfolio shows, so the hero must look like the render: the big line, the downloads and the Stick, all above the fold at 1440 wide.

## Done means
- Desktop and phone screenshots of the built page match the renders. Put them on the PR.
- `npm run build` passes in sticks-web with the new pin.
- No ROKCT credit and no direct GitHub download link anywhere on the page.
- The Site shots workflow goes green on main, and the new desktop and phone shots appear on `site-shots`.
