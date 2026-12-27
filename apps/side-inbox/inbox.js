import { connect } from "/__graft/sdk/app.js";

const messages = [
  { id: "1", from: "Ada", subject: "Lamp order", body: "The lamp ships on Monday." },
  { id: "2", from: "Grace", subject: "Invoice", body: "Attached: the invoice for the chair." },
  { id: "3", from: "Linus", subject: "Hello", body: "Just saying hello." },
];

const app = await connect({ fallback: "standalone" });

function render(route = location.pathname + location.search + location.hash) {
  const id = /^\/m\/(\w+)$/.exec(new URL(route, location.href).pathname)?.[1];
  const list = document.getElementById("list");
  list.replaceChildren(...messages.map((m) => {
    const li = document.createElement("li");
    const a = Object.assign(document.createElement("a"), { href: "/m/" + m.id, textContent: m.from + ": " + m.subject });
    if (m.id === id) a.setAttribute("aria-current", "page");
    li.append(a);
    return li;
  }));
  const m = messages.find((x) => x.id === id);
  document.getElementById("message").textContent = m ? m.body : "Pick a message.";
  document.getElementById("route").textContent = route;
  const h = app.history;
  document.getElementById("history").textContent = (h.bound ? "bound (" + h.mode + ")" : "not bound") + ", entry " + (h.index + 1) + " of " + h.length;
}

document.addEventListener("click", (e) => {
  const a = e.target instanceof Element ? e.target.closest("a") : null;
  if (!a || a.origin !== location.origin || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  history.pushState(null, "", a.pathname);
  render();
});
// Back and forward, and the host's own navigations to a route of the app, come here instead of a popstate event.
app.onNavigate((route, pop) => {
  history.replaceState(pop?.state ?? null, "", route);
  render(route);
}, { pop: true });

render();
app.ready();
