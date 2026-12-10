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
