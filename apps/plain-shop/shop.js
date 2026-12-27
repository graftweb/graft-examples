// A router of a few lines: links and the search form push routes, popstate renders the route the history is at.
const items = { 1: "Lamp", 2: "Chair", 3: "Desk" };

function render() {
  const url = new URL(location.href);
  const q = url.searchParams.get("q");
  const lang = url.searchParams.get("lang");
  const item = /^\/item\/(\d+)$/.exec(url.pathname);
  let html;
  if (item) html = "<h1 id=title>" + (items[item[1]] ?? "No such item") + "</h1><p>Item " + item[1] + "</p>";
  else if (url.pathname === "/cart") html = "<h1 id=title>Cart</h1><p>Empty.</p>";
  else {
    const found = Object.entries(items).filter(([, n]) => !q || n.toLowerCase().includes(q.toLowerCase()));
    html = "<h1 id=title>" + (q ? "Results for " + escape(q) : "All items") + "</h1><ul>" +
      found.map(([id, n]) => '<li><a href="/item/' + id + '">' + n + "</a></li>").join("") + "</ul>";
  }
  if (lang) html += "<p id=lang>lang=" + escape(lang) + "</p>";
  document.getElementById("view").innerHTML = html;
  document.getElementById("route").textContent = location.pathname + location.search + location.hash;
  document.getElementById("length").textContent = String(history.length);
}

const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function go(to) {
  history.pushState({ at: Date.now() }, "", to);
  render();
}

document.addEventListener("click", (e) => {
  const a = e.target instanceof Element ? e.target.closest("a") : null;
  if (!a || a.origin !== location.origin || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  go(a.pathname + a.search + a.hash);
});
document.getElementById("search").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = new FormData(e.target).get("q");
  go(q ? "/?q=" + encodeURIComponent(q) : "/");
});
document.getElementById("back").addEventListener("click", () => history.back());
addEventListener("popstate", render);
render();
