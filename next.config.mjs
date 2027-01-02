/** @type {import('next').NextConfig} */
const nextConfig = {
  // Compose-time configuration for the SDKs this shell composes.
  //
  // `env` entries are inlined into the bundle at build time, which is what
  // makes this file the right place for a switch that is a PROPERTY OF THIS
  // SHELL rather than of a deployment: it is committed, it needs nothing set
  // in the Vercel project, and it cannot drift between environments.
  //
  // It is also the only durable place for one. An SDK-installed file is
  // rewritten by every compose - `scripts/compose.sh`
  // reconcile_tracked_host_files() spells out that even for a path this repo
  // tracks, "compose installs the SDK copy over it at build time" - and
  // composer.json is re-materialised from the registry template. next.config.mjs
  // is host-owned and installed by nobody, so it survives.
  env: {
    // ROKCT_TENANT_LINK picks how auth_sdk finds where a person signs in.
    // "one-site": usesticks.com is the sign-in for the platform and for every
    // business on it (Ray 2026-12-22), so the page asks the platform
    // (ROKCT_BASE_URL) and signs in at the address it answers. Until the
    // server is the one site it signs in at the platform address, as
    // "single-tenant" did. No database either way.
    ROKCT_TENANT_LINK: "one-site",
    // Where a signed-in person starts. / stays the public front page.
    ROKCT_SIGNED_IN_HOME: "/handson",
  },

  // usesticks.com /funding split (agent_sdk >= 1.46.0). /funding itself is
  // the default view, built once and cached by Next. A visit that needs more
  // is drawn by /funding/filtered instead, with the address in the browser
  // still /funding?...: an address with a list param (tenders=18,
  // grants_q=..., equity_place=...) or a visitor who reads another language
  // (the rk-lang cookie, since the cached page is the English one).
  // beforeFiles, so it runs ahead of the /funding page itself.
  async rewrites() {
    const kinds = ["tenders", "grants", "equity"];
    const params = kinds.flatMap((k) => [
      k,
      `${k}_q`,
      `${k}_place`,
      `${k}_type`,
    ]);
    const to = "/funding/filtered";
    return {
      beforeFiles: [
        ...params.map((key) => ({
          source: "/funding",
          has: [{ type: "query", key }],
          destination: to,
        })),
        {
          source: "/funding",
          has: [{ type: "cookie", key: "rk-lang", value: "(?!en$).*" }],
          destination: to,
        },
        // Browsers ask for this one by themselves (a 404 in Ray's console, 2026-12-24).
        { source: "/favicon.ico", destination: "/sticks-icon.svg" },
      ],
    };
  },

  // A page opened again within half a minute shows at once and asks nothing (Ray 2026-12-24: "its use is not smooth").
  // Something saved or answered throws these copies away, so nobody sees an old figure after their own change.
  experimental: { staleTimes: { dynamic: 30, static: 30 } },

  // Do not advertise the framework in responses.
  poweredByHeader: false,

  async headers() {
    return [
      {
        // Enforced. Same policy as the platform ingress, which sends it on every host. Checked against the public
        // pages in a browser with zero violations. Inline scripts stay allowed because the framework bootstraps with them.
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; connect-src 'self' https: wss:; media-src 'self' https: blob:; frame-src 'self' https:; worker-src 'self' blob:; form-action 'self' https:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
      {
        // The app screens are SVG from the app's repo. Render it as a picture only: no script, no external loads, no framing.
        source: "/screens/:file",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Plain files since agent_sdk 1.51.0's sticks-screens-fetch.mjs: browsers keep them an hour, as before.
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=3600",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
