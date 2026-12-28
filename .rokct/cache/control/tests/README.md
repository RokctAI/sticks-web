# control_sdk Next.js tests

Tests of the SDK's Next.js templates, run with Node's own test runner (no packages):

```
node --import ./nextjs/tests/register.mjs --test nextjs/tests/*.test.ts
```

Run from the repo root. `register.mjs` maps the files other SDKs install to stand-ins in `stubs/`, and other
`@/...` imports to `nextjs/templates`. Nothing here is installed into an app.
