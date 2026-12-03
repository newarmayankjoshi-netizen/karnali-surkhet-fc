// Google Analytics for every page, with cookie consent for EU/UK/Swiss visitors.
// Loaded in <head> on every page, before any other script, so `gtag` exists
// before page scripts (like contact-form.js) send events.
(() => {
  const MEASUREMENT_ID = "G-PGXGYXMRKR";
  const STORAGE_KEY = "ksfc-analytics-consent"; // "granted" | "denied"
  // Where the law requires asking before analytics cookies are used:
  // EU + EEA (Iceland, Liechtenstein, Norway), UK and Switzerland.
  const ASK_FIRST = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH"];

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  const gtag = window.gtag;

  function storedChoice() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }

  // Consent defaults. Google applies the region rule using the visitor's
  // location, so EU/UK/Swiss visitors get no analytics cookies until they
  // accept. Ads features are always off; this site doesn't use them.
  gtag("consent", "default", { analytics_storage: "denied", region: ASK_FIRST });
  gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  const saved = storedChoice();
  if (saved === "granted" || saved === "denied") gtag("consent", "update", { analytics_storage: saved });

  gtag("js", new Date());
  gtag("config", MEASUREMENT_ID);
  const tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
  document.head.appendChild(tag);

  // Count email and WhatsApp clicks on any page. Only the method, whether it
  // was the club address, and the page are sent, never the address itself.
  // News share buttons are counted as "share" (which button, which article), not as contacts.
  document.addEventListener("click", e => {
    const share = e.target.closest && e.target.closest("a.share-link");
    if (share) {
      gtag("event", "share", {
        method: share.dataset.share,
        content_type: "article",
        item_id: location.pathname.replace(/^\/|\.html$/g, ""),
      });
      return;
    }
    const link = e.target.closest && e.target.closest('a[href^="mailto:"], a[href^="https://wa.me/"]');
    if (!link) return;
    const email = link.href.indexOf("mailto:") === 0;
    gtag("event", "contact_click", {
      contact_method: email ? "email" : "whatsapp",
      contact_recipient: link.href === "mailto:admin@karnalisurkhetfc.com" ? "club" : "individual",
      link_location: location.pathname.replace(/^\/|\.html$/g, "") || "index",
    });
  });

  // ---- Consent banner -------------------------------------------------------
  // The browser can't see the visitor's country, so the banner uses the time
  // zone as a stand-in. Google's own location check above is what actually
  // keeps cookies off; the banner gives those visitors a way to say yes.
  const TEXT = {
    en: {
      label: "Cookie choice",
      body: "We'd like to use Google Analytics cookies to understand how people use this website. Your name and messages are never shared with Google Analytics.",
      more: "Privacy",
      accept: "Accept",
      decline: "Decline",
    },
    ne: {
      label: "कुकी छनोट",
      body: "मानिसहरूले यो वेबसाइट कसरी प्रयोग गर्छन् भनेर बुझ्न हामी Google Analytics कुकीहरू प्रयोग गर्न चाहन्छौं। तपाईंको नाम र सन्देश कहिल्यै Google Analytics सँग साझा गरिँदैन।",
      more: "गोपनीयता",
      accept: "स्वीकार गर्नुहोस्",
      decline: "अस्वीकार गर्नुहोस्",
    },
  };
  let banner = null;

  function lang() { return document.documentElement.lang === "ne" ? "ne" : "en"; }

  function fillBanner() {
    if (!banner) return;
    const t = TEXT[lang()];
    banner.setAttribute("aria-label", t.label);
    banner.querySelector("[data-k=body]").textContent = t.body + " ";
    banner.querySelector("[data-k=more]").textContent = t.more;
    banner.querySelector("[data-k=accept]").textContent = t.accept;
    banner.querySelector("[data-k=decline]").textContent = t.decline;
  }

  function choose(value) {
    try { localStorage.setItem(STORAGE_KEY, value); } catch (e) {}
    gtag("consent", "update", { analytics_storage: value });
    if (value === "denied") deleteAnalyticsCookies();
    closeBanner();
  }

  // Withdrawing consent should also remove cookies Google Analytics already
  // set (_ga, _ga_XXXX). They may be on this host or the parent domain.
  function deleteAnalyticsCookies() {
    const names = document.cookie.split(";").map(c => c.split("=")[0].trim()).filter(n => /^_ga(_|$)/.test(n));
    const host = location.hostname;
    const domains = ["", host, "." + host, "." + host.split(".").slice(-2).join(".")];
    for (const name of names) {
      for (const d of domains) {
        document.cookie = name + "=; Max-Age=0; path=/" + (d ? "; domain=" + d : "");
      }
    }
  }

  function closeBanner() {
    if (banner) banner.remove();
    banner = null;
  }

  function openBanner() {
    if (banner) return;
    if (!document.getElementById("ksfc-consent-style")) {
      const st = document.createElement("style");
      st.id = "ksfc-consent-style";
      st.textContent = ".ksfc-consent{position:fixed;left:12px;right:12px;bottom:12px;z-index:10000;max-width:720px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;padding:16px 18px;background:#0b3023;color:#f3f0e7;border:1px solid #a6d66c66;border-radius:12px;box-shadow:0 10px 40px #000a;font:14px/1.5 Inter,Arial,sans-serif}.ksfc-consent p{flex:1 1 300px;margin:0}.ksfc-consent a{color:#a6d66c;text-decoration:underline}.ksfc-consent .ksfc-consent-actions{display:flex;gap:10px;flex:0 0 auto}.ksfc-consent button{min-height:44px;padding:10px 18px;border:1px solid #a6d66c;border-radius:8px;font:inherit;font-weight:800;cursor:pointer}.ksfc-consent [data-k=accept]{background:#a6d66c;color:#10291d}.ksfc-consent [data-k=decline]{background:transparent;color:#f3f0e7}.ksfc-consent button:focus-visible,.ksfc-consent a:focus-visible{outline:2px solid #f3f0e7;outline-offset:2px}@media(max-width:480px){.ksfc-consent .ksfc-consent-actions{flex:1 1 100%}.ksfc-consent button{flex:1}}";
      document.head.appendChild(st);
    }
    banner = document.createElement("section");
    banner.className = "ksfc-consent";
    banner.setAttribute("role", "region");
    banner.innerHTML = '<p><span data-k="body"></span><a data-k="more" href="/privacy.html"></a></p><div class="ksfc-consent-actions"><button type="button" data-k="decline"></button><button type="button" data-k="accept"></button></div>';
    banner.querySelector("[data-k=accept]").addEventListener("click", () => choose("granted"));
    banner.querySelector("[data-k=decline]").addEventListener("click", () => choose("denied"));
    fillBanner();
    document.body.appendChild(banner);
  }

  function inAskFirstTimeZone() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      // Europe/* plus EU/EEA places whose time zones sit under other regions.
      return /^Europe\//.test(tz) ||
        /^(Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)|Asia\/(Nicosia|Famagusta)|Arctic\/Longyearbyen|America\/(Guadeloupe|Martinique|Cayenne|St_Barthelemy|Marigot)|Indian\/(Reunion|Mayotte))$/.test(tz);
    } catch (e) { return false; }
  }

  // Lets the privacy page's "Cookie settings" button reopen the banner.
  window.ksfcConsent = { open: openBanner };
  document.addEventListener("ksfc:lang-applied", fillBanner);
  document.addEventListener("DOMContentLoaded", () => {
    const settings = document.getElementById("cookie-settings");
    if (settings) settings.addEventListener("click", openBanner);
    if (!saved && inAskFirstTimeZone()) openBanner();
  });
})();
