import { useEffect, useState } from "react";
import { Link, Route, Routes, useLocation, useNavigate, useNavigationType, useSearchParams } from "react-router";
import { GraftApp, useGraftHost, useHostHistoryAdapter } from "@graftweb/react/host";
import { HANDBOOK, INBOX, SHOP, basename, installApps } from "./apps";

// The host's own query parameters: ?lang= (the select above) and ?runtime= (main.tsx).
const HOST_PARAMS = ["lang", "runtime"];

// One adapter per component that binds an app: it follows react-router's location and makes entries with navigate.
function useAdapter() {
  return useHostHistoryAdapter({ location: useLocation(), navigationType: useNavigationType(), navigate: useNavigate(), basename });
}

export function Demo() {
  const host = useGraftHost();
  const [installed, setInstalled] = useState<string | null>(null);
  useEffect(() => {
    // The repository root: apps/ is next to this page.
    const root = new URL("..", new URL(import.meta.env.BASE_URL, window.location.origin)).href;
    installApps(host, root).then(
      (ids) => setInstalled(ids.join(", ")),
      (e) => setInstalled("install failed: " + e.message),
    );
  }, [host]);
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  // The host's own parameter: the bindings keep it as it is (hostParams).
  const setLang = (lang: string) =>
    setParams((p) => {
      if (lang) p.set("lang", lang);
      else p.delete("lang");
      return p;
    });

  return (
    <>
      <header>
        <strong>Route binding</strong>
        <code id="url">{basename + location.pathname + location.search + location.hash}</code>
        <label>
          lang{" "}
          <select id="lang" value={params.get("lang") ?? ""} onChange={(e) => setLang(e.target.value)}>
            <option value="">–</option>
            <option value="en">en</option>
            <option value="zh">zh</option>
          </select>
        </label>
        <span id="installed">{installed ?? "installing…"}</span>
      </header>
      <nav>
        <Link to="/">Home</Link>
        <Link to="/shop">Shop (path binding, no SDK)</Link>
        <Link to="/shop/item/2">Shop: chair</Link>
        <Link to="/docs">Handbook (path binding, multi-page)</Link>
        <Link to={{ pathname: location.pathname, search: withPanel(params, "/m/2") }}>Inbox: message 2</Link>
      </nav>
      <main>
        {installed && !installed.startsWith("install failed") && (
          <Routes>
            <Route index element={<Home />} />
            <Route path="shop/*" element={<Shop />} />
            <Route path="docs/*" element={<Handbook />} />
          </Routes>
        )}
      </main>
      <aside>{installed && !installed.startsWith("install failed") && <Inbox />}</aside>
    </>
  );
}

// A host link to a route of the parameter-bound app: the same page with ?panel= set.
function withPanel(params: URLSearchParams, route: string): string {
  const p = new URLSearchParams(params);
  p.set("panel", route);
  return "?" + p.toString();
}

function Home() {
  return (
    <div style={{ padding: "1rem" }}>
      <p>
        The shop and the handbook are bound to this page's paths, the inbox to its <code>panel</code> parameter. Use the
        apps, then the browser's back and forward buttons, reload, or copy the URL into another tab.
      </p>
    </div>
  );
}

// A path binding: the shop's routes are the host's paths below /shop. lang is the host's own parameter: the shop's
// ?lang= becomes ?app.lang= next to it. keepAlive: going to another page and back keeps the shop where it was.
function Shop() {
  const adapter = useAdapter();
  return <GraftApp appId={SHOP} keepAlive title="Shop" style={{ border: 0, width: "100%", height: "100%" }} bind={{ path: basename + "/shop", adapter, hostParams: HOST_PARAMS }} />;
}

// A multi-page site, bound the same way: every page it loads is one host entry.
function Handbook() {
  const adapter = useAdapter();
  return <GraftApp appId={HANDBOOK} title="Handbook" style={{ border: 0, width: "100%", height: "100%" }} bind={{ path: basename + "/docs", adapter, hostParams: HOST_PARAMS }} />;
}

// A parameter binding: the inbox's route is the value of ?panel=, on every page of the host.
function Inbox() {
  const adapter = useAdapter();
  return <GraftApp appId={INBOX} title="Inbox" style={{ border: 0, width: "100%", flex: 1 }} bind={{ param: "panel", adapter }} />;
}
