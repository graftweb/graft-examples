document.getElementById("route").textContent = location.pathname + location.search + location.hash;
const results = document.getElementById("results");
if (results) {
  const q = new URLSearchParams(location.search).get("q") ?? "";
  results.textContent = q ? "Nothing found for “" + q + "”." : "Type something to search.";
}
