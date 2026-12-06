/* news.js: category filter on news.html. Without JavaScript every article is listed. */
(() => {
  const bar = document.querySelector(".news-filters");
  const cards = [...document.querySelectorAll(".news-card")];
  const empty = document.querySelector(".news-empty");
  if (!bar || !cards.length) return;
  const buttons = [...bar.querySelectorAll(".news-filter")];
  const known = new Set(buttons.map((b) => b.dataset.filter));

  const show = (filter, updateUrl) => {
    if (!known.has(filter)) filter = "all";
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
    let first = true;
    cards.forEach((c) => {
      const match = filter === "all" || c.dataset.category === filter;
      c.hidden = !match;
      c.classList.toggle("news-featured", match && first);
      if (match) first = false;
    });
    if (empty) empty.hidden = !first;
    if (updateUrl) {
      const url = new URL(location.href);
      if (filter === "all") url.searchParams.delete("category");
      else url.searchParams.set("category", filter);
      history.replaceState(null, "", url);
    }
  };

  bar.addEventListener("click", (e) => {
    const b = e.target.closest(".news-filter");
    if (b) show(b.dataset.filter, true);
  });
  bar.hidden = false;
  show(new URL(location.href).searchParams.get("category") || "all", false);
})();
