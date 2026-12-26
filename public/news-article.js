(() => {
  const button = document.querySelector("[data-copy-link]");
  const status = document.querySelector(".news-copy-status");
  const canonical = document.querySelector('link[rel="canonical"]').href;
  button.hidden = false;
  button.addEventListener("click", async () => {
    const ne = document.documentElement.lang === "ne";
    status.hidden = false;
    try {
      await navigator.clipboard.writeText(canonical);
      status.textContent = ne ? "लिङ्क प्रतिलिपि भयो।" : "Link copied.";
    } catch {
      status.textContent = ne ? `यो लिङ्क प्रतिलिपि गर्नुहोस्। ${canonical}` : `Copy this link. ${canonical}`;
    }
  });
  document.addEventListener("ksfc:lang-applied", () => {
    status.hidden = true;
    status.textContent = "";
  });
})();

// Squad announcements (layout: squad): position counters, cards that slide in, tap to enlarge.
(() => {
  const article = document.querySelector(".news-squad");
  if (!article) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const digits = (n, ne) => ne ? String(n).replace(/\d/g, (d) => "०१२३४५६७८९"[d]) : String(n);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  };

  const dialog = el("dialog", "squad-dialog");
  const big = el("img", "squad-big");
  const bar = el("div", "squad-bar");
  const prev = el("button", "squad-prev", "‹");
  const count = el("span", "squad-count");
  const next = el("button", "squad-next", "›");
  const close = el("button", "squad-close", "×");
  for (const b of [prev, next, close]) b.type = "button";
  bar.append(prev, count, next);
  // The large image joins the page only when a card is opened, so there is never an empty picture.
  dialog.append(close, bar);
  count.setAttribute("aria-live", "polite");
  article.append(dialog);
  let cards = [], current = 0;
  const show = (i) => {
    const ne = document.documentElement.lang === "ne";
    current = (i + cards.length) % cards.length;
    big.src = cards[current].src;
    big.alt = cards[current].alt;
    count.textContent = digits(current + 1, ne) + " / " + digits(cards.length, ne);
  };
  prev.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", () => show(current + 1));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(current - 1);
    if (e.key === "ArrowRight") show(current + 1);
  });

  const open = (images, i) => {
    const ne = document.documentElement.lang === "ne";
    prev.setAttribute("aria-label", ne ? "अघिल्लो कार्ड" : "Previous card");
    next.setAttribute("aria-label", ne ? "अर्को कार्ड" : "Next card");
    close.setAttribute("aria-label", ne ? "बन्द गर्नुहोस्" : "Close");
    dialog.setAttribute("aria-label", ne ? "खेलाडी कार्ड" : "Player card");
    cards = images;
    if (!big.isConnected) bar.before(big);
    show(i);
    dialog.showModal();
  };

  // The pitch replaces the collage picture, which stays for visitors without JavaScript.
  const collage = article.querySelector(".news-figure");
  if (collage) collage.hidden = true;

  const reveal = !still && "IntersectionObserver" in window && new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("squad-in");
      reveal.unobserve(entry.target);
    }
  }, { threshold: 0.15 });

  for (const body of article.querySelectorAll(".news-body")) {
    const ne = body.lang === "ne";
    const strip = el("div", "squad-stats");
    strip.dataset.langOnly = ne ? "ne" : "en";
    strip.lang = ne ? "ne" : "en";
    strip.hidden = body.hidden;
    const images = [...body.querySelectorAll(".news-posters img")];
    for (const heading of body.querySelectorAll("h2")) {
      const total = heading.nextElementSibling.querySelectorAll("img").length;
      const number = el("strong", "squad-number", digits(total, ne));
      const stat = el("button", "squad-stat");
      stat.type = "button";
      stat.append(number, el("span", "squad-label", heading.textContent));
      stat.addEventListener("click", () => heading.scrollIntoView({ behavior: still ? "auto" : "smooth" }));
      strip.append(stat);
      if (still) continue;
      const start = performance.now();
      const tick = (now) => {
        const done = Math.min(1, (now - start) / 900);
        number.textContent = digits(Math.round(total * done), ne);
        if (done < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    // Every player on a pitch, by position: goalkeepers at the bottom, forwards at the top.
    const pitch = el("div", "squad-pitch");
    pitch.dataset.langOnly = strip.dataset.langOnly;
    pitch.lang = strip.lang;
    pitch.hidden = body.hidden;
    const names = [...body.querySelectorAll("tbody th")].map((cell) => cell.textContent.trim());
    let n = 0;
    // Half a pitch: the halfway line at the top, our goal at the bottom.
    for (const mark of ["edge", "circle", "arc", "box", "goal-area", "goal"]) {
      const line = el("span", "squad-mark squad-mark-" + mark);
      line.setAttribute("aria-hidden", "true");
      pitch.append(line);
    }
    const headings = [...body.querySelectorAll("h2")];
    let group = 0;
    for (const gallery of body.querySelectorAll(".news-posters")) {
      const row = el("div", "squad-row");
      for (const img of gallery.querySelectorAll("img")) {
        const i = n++;
        const token = el("button", "squad-token");
        token.type = "button";
        token.style.setProperty("--delay", i * 70 + "ms");
        const face = el("span", "squad-face");
        const photo = el("img", "");
        photo.src = img.getAttribute("src");
        photo.alt = "";
        face.append(photo);
        token.append(face, el("span", "squad-name", names[i]));
        token.addEventListener("click", () => open(images, i));
        row.append(token);
      }
      row.prepend(el("span", "squad-line-name", headings[group++].textContent));
      pitch.querySelector(".squad-mark-goal").after(row);
    }
    body.before(pitch, strip);

    images.forEach((img) => {
      const card = el("button", "squad-card");
      card.type = "button";
      card.style.setProperty("--delay", ([...img.parentElement.children].indexOf(img) % 3) * 110 + "ms");
      img.before(card);
      card.append(img);
      card.addEventListener("click", () => open(images, images.indexOf(img)));
      if (reveal) {
        card.classList.add("squad-wait");
        reveal.observe(card);
      }
    });
  }
})();
