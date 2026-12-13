/* Progressive enhancement for the news index and its media. */
(() => {
  const lang = () => document.documentElement.lang === "ne" ? "ne" : "en";
  const list = document.querySelector(".news-list");
  if (list) {
    const pageSize = 5;
    const cards = [...list.querySelectorAll(".news-card")];
    const lead = list.querySelector(".news-featured");
    const filters = document.querySelector(".news-filters");
    const buttons = [...filters.querySelectorAll(".news-filter")];
    const input = document.querySelector(".news-search input");
    const pagination = document.querySelector(".news-pagination");
    const params = new URLSearchParams(location.search);
    let category = params.get("category") || "all";
    let limit = pageSize;

    const normalize = (value) => value.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
    const searchText = cards.map((card) => normalize(card.textContent));
    const terms = () => normalize(input.value).split(" ").filter(Boolean);
    const matching = (searchTerms) => cards.filter((card, index) =>
      (category === "all" || card.dataset.category === category) &&
      searchTerms.every((term) => searchText[index].includes(term)));

    function render() {
      if (!buttons.some((button) => button.dataset.filter === category)) category = "all";
      buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === category)));
      const searchTerms = terms();
      const editorial = category === "all" && !searchTerms.length && Boolean(lead);
      const matches = matching(searchTerms);
      const shown = new Set(matches.slice(0, limit));
      cards.forEach((card, index) => {
        card.hidden = !shown.has(card);
        card.classList.toggle("news-featured", editorial ? card === lead : (category !== "all" || searchTerms.length > 0) && card === matches[0]);
        card.classList.toggle("news-secondary", editorial && index > 0 && index < 3);
      });
      list.classList.toggle("news-editorial", editorial);
      document.querySelector(".news-empty").hidden = Boolean(matches.length || searchTerms.length);
      document.querySelector(".news-search-empty").hidden = Boolean(matches.length || !searchTerms.length);
      pagination.hidden = matches.length <= limit;
    }

    filters.addEventListener("click", (event) => {
      const button = event.target.closest(".news-filter");
      if (!button) return;
      category = button.dataset.filter;
      limit = pageSize;
      const url = new URL(location.href);
      if (category === "all") url.searchParams.delete("category");
      else url.searchParams.set("category", category);
      history.replaceState(null, "", url);
      render();
    });
    input.addEventListener("input", () => {
      limit = pageSize;
      render();
    });
    pagination.querySelector("button").addEventListener("click", () => {
      const firstNew = matching(terms())[limit];
      limit += pageSize;
      render();
      firstNew?.querySelector("a").focus();
    });
    document.querySelector(".news-tools").hidden = false;
    filters.hidden = false;
    render();
  }

  document.querySelectorAll(".media-category").forEach((label) => {
    const select = label.querySelector("select");
    const cards = label.closest("section").querySelectorAll("[data-media-category]");
    const options = [...select.options].map((option) => [option, option.textContent]);
    const translate = () => options.forEach(([option, english]) => {
      option.textContent = lang() === "ne" ? option.dataset.ne : english;
    });
    select.addEventListener("change", () => cards.forEach((card) => {
      card.hidden = select.value !== "all" && card.dataset.mediaCategory !== select.value;
    }));
    document.addEventListener("ksfc:lang-applied", translate);
    translate();
    label.hidden = false;
  });

  const gallery = document.querySelector(".gallery-dialog");
  if (gallery && typeof gallery.showModal === "function") {
    let photos = [];
    let current = 0;
    let opener;
    let touchStart;
    const image = document.createElement("img");
    image.className = "gallery-full";
    const caption = gallery.querySelector("figcaption");
    const count = gallery.querySelector(".gallery-count");
    const controls = [...gallery.querySelectorAll("[data-step]")];
    function show() {
      const link = photos[current];
      image.src = link.href;
      image.alt = link.querySelector("img").alt;
      if (!image.isConnected) caption.before(image);
      const original = link.closest("figure").querySelector("figcaption");
      caption.replaceChildren(...Array.from(original.children, (child) => child.cloneNode(true)));
      const position = `${current + 1} / ${photos.length}`;
      count.textContent = lang() === "ne" ? position.replace(/\d/g, (digit) => "०१२३४५६७८९"[digit]) : position;
      controls.forEach((button) => { button.disabled = photos.length < 2; });
    }
    function step(by) {
      current = (current + by + photos.length) % photos.length;
      show();
    }
    document.querySelectorAll(".gallery-open").forEach((link) => {
      link.addEventListener("click", (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        photos = [...link.closest(".gallery-group").querySelectorAll(".gallery-open")];
        current = photos.indexOf(link);
        opener = link;
        show();
        gallery.showModal();
      });
    });
    gallery.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      step(event.key === "ArrowLeft" ? -1 : 1);
    });
    controls.forEach((button) => button.addEventListener("click", () => step(Number(button.dataset.step))));
    image.addEventListener("touchstart", (event) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : undefined;
    }, { passive: true });
    image.addEventListener("touchend", (event) => {
      if (!touchStart) return;
      const dx = event.changedTouches[0].clientX - touchStart.clientX;
      const dy = event.changedTouches[0].clientY - touchStart.clientY;
      touchStart = undefined;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    }, { passive: true });
    image.addEventListener("touchcancel", () => { touchStart = undefined; });
    document.addEventListener("ksfc:lang-applied", () => { if (gallery.open) show(); });
    gallery.querySelector(".media-close").addEventListener("click", () => gallery.close());
    gallery.addEventListener("close", () => opener?.focus());
  }

  const player = document.querySelector(".video-dialog");
  if (player && typeof player.showModal === "function") {
    const frame = player.querySelector(".video-frame");
    let opener;
    document.querySelectorAll(".media-play").forEach((link) => {
      link.addEventListener("click", (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        const title = link.querySelector(`[data-lang-only="${lang()}"]`).textContent;
        const embed = document.createElement(link.dataset.youtube ? "iframe" : "video");
        if (link.dataset.youtube) {
          embed.src = `https://www.youtube-nocookie.com/embed/${link.dataset.youtube}?autoplay=1&hl=${lang()}`;
          embed.title = title;
          embed.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
          embed.allowFullscreen = true;
        } else {
          embed.setAttribute("aria-label", title);
          embed.controls = true;
          embed.playsInline = true;
          embed.autoplay = true;
          embed.src = link.getAttribute("href");
        }
        frame.classList.toggle("video-portrait", link.dataset.format === "portrait");
        frame.replaceChildren(embed);
        player.showModal();
      });
    });
    player.querySelector(".media-close").addEventListener("click", () => player.close());
    player.addEventListener("close", () => {
      frame.querySelector("video")?.pause();
      frame.replaceChildren();
      opener?.focus();
    });
  }
})();
