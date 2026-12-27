# Graft examples

Examples of [Graft](https://github.com/graftweb/graft): hosts and apps that exercise the SDKs end to end, built on the
`@graftweb/*` packages from npm. They are also end-to-end scenarios (`e2e/`). References such as "Graft docs/design/04
§SDK.7" in the sources point into the [Graft repository](https://github.com/graftweb/graft/tree/main/docs).

| Path | What |
|---|---|
| `host/` | A demo host page: installs the two apps below, mounts them, exposes host methods, emits a plain and a cancelable event, hibernates and resumes instances, shows diagnostics. Plain ES modules, no build. |
| `apps/vanilla-notes/` | The minimal app: `graft.json` + `index.html`, the SDK from the runtime origin (`/__graft/sdk/app.js`), no build. Calls a host method, keeps notes in its private storage domain, saves a snapshot on suspend. |
| `apps/vite-orders/` | A built app (Vite + TypeScript, `@graftweb/app`): a typed contract shared with the host, a method other apps may call (`allow: "*"`), a cancelable event, route reporting. |
| `react-host/` | A React host (Vite, `@graftweb/react/host`): `GraftHostProvider`, `<GraftApp>` with params and `keepAlive` (hiding the app hibernates it), `useHostMethod`, `useHostEvent`, `useInstance` to call the app. Installs the app below from its `.graft`. |
| `apps/react-tasks/` | A React app (Vite, `@graftweb/react/app`, `graft()` of `@graftweb/vite-plugin` packs it): `GraftProvider`, `useGraftContext` (the host's params), `useStorageFile` (its list), `useGraftMethod`, `useGraftEvent`, an event to the host. |
| `route-host/` | Route binding (Vite, React Router, `@graftweb/react/host`): apps whose routes are the host's URL, so back and forward, reloads and copied links reach them. A path binding of a single-page app without the SDK (`/route-host/shop/…`, with the host's own `?lang=` kept apart from the app's), a path binding of a multi-page site (`/route-host/docs/…`), and a side panel bound to the `?panel=` parameter on every page. Installs the three apps below from their files. |
| `apps/plain-shop/` | A single-page app with its own small History API router and no Graft SDK; `"routing": { "bindable": true }` is all it takes to be bound. |
| `apps/mpa-handbook/` | A multi-page site (`routes.mode: "static"`): links, a fragment link and a GET search form, each page a document. Bindable. |
| `apps/side-inbox/` | A side panel app with the SDK from the runtime origin: shows `app.history` and handles back and forward itself (`app.onNavigate(fn, { pop: true })`). Bindable. |
| `element/` | `<graft-app>`: an app instance as a custom element (`defineGraftElement` of `@graftweb/host/element`), mounted, moved to another parent (the instance continues), removed (it ends) and added again. Plain ES modules, no build. |
| `erp/` | An ERP-style host: orders it owns, a shared storage domain of invoices, a cancelable `erp.beforeDelete`, and an "assistant" that generates an app in the page, packs and checks it with `@graftweb/pack`, previews it as a draft (granting the draft read access to the invoices) and publishes it. `host.describeForAI()` shows what an assistant would be told. |
| `check/` | A browser check: probes what Graft relies on (IndexedDB, OPFS and sync access handles, Web Locks, BroadcastChannel, the service worker and Cache Storage on the runtime origin) and runs a probe app through a host (install, mount, warm mount, round trip, transfer, a 16 MiB stream, app storage). Shows a table; "Copy JSON" copies the report. |
| `tauri/` | Graft apps in a Tauri 2 application: a custom protocol serves the packages, one origin per app, no service worker (Graft docs/design/01 §10.2.1). See its README. |

## Run

```sh
npm install
npm run build                 # apps/vite-orders, apps/react-tasks, react-host, route-host
PORT=8788 node server.mjs     # the pages on localhost, the runtime origin on {app}.localhost
```

Open http://localhost:8788/host/, /react-host/, /route-host/, /element/, /erp/ or /check/. Browsers resolve
`*.localhost` to the loopback address, treat it as a secure context and every `<key>.localhost` as a site of its own,
so each app gets an origin of its own. `server.mjs` serves the runtime origin's site from `@graftweb/runtime`
(`siteDir()` of `@graftweb/runtime/node`). The pages map the packages' `dist/` in `node_modules` with an import map, so
they run without a bundler. Every page takes another runtime origin with `?runtime=https://{app}.graftrun.example`.

## End-to-end tests

```sh
npx playwright install --with-deps chromium firefox webkit
npm test                      # Chromium, Firefox and WebKit, against server.mjs
```

`GRAFT_E2E_RUNTIME=https://{app}.graftrun.top npm test` runs them with the pages on the local server and the apps on
another runtime origin (it must list `http://localhost:4400` among its hosts).
`GRAFT_E2E_BASE=https://graftweb.github.io/graft-examples/ npm test` runs them against the deployed demo site and its
runtime origin instead of the local server.

## Demo site

`node build-site.mjs --out _site` lays out the example hosts, the check page and the packages' `dist/` they import as a
static site, with the runtime origin set to `https://{app}.graftrun.top` (`--runtime` for another).
The route binding demo owns every URL below `route-host/` (its bound paths), and GitHub Pages has no fallback for unknown paths other than a `404.html` at the root of the site: `build-site.mjs` builds `route-host/` again for the site's path (`--base`, by default `/graft-examples/`) and copies its page to `404.html`, so a reload or a link to a bound path opens the demo (with status 404, which browsers ignore for display).
`.github/workflows/pages.yml` builds it and deploys it to GitHub Pages, https://graftweb.github.io/graft-examples/, on
every push to `main`. The runtime origin must list the site's origin (`https://graftweb.github.io`) among the hosts in its
`__graft/runtime.json` (and its `frame-ancestors`), or it refuses to load apps for it.

## License

Apache-2.0
