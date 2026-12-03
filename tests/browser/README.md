# Account browser smoke test

These tests use synthetic accounts and intercept Supabase Auth and REST requests. They do not exercise real email, production credentials, database RLS, or Supabase service behavior.

From the repository root, install the optional test-only browser dependencies outside the project package manifest:

```sh
npm install --prefix .cache/browser --no-save playwright-core @sparticuz/chromium
npm run dev -- --host 0.0.0.0 --port 4184
# In another terminal:
node tests/browser/account-flow.mjs
```

The test expects the application at `http://127.0.0.1:4184` and a Supabase URL/key configured locally; the requests are mocked before navigation. Chromium may require system NSS/NSPR libraries. In minimal Linux environments the `al2023.tar.br` archive included with `@sparticuz/chromium` contains compatible libraries; extract them into a local directory and set `LD_LIBRARY_PATH` when running the test. Do not use this test against production.
