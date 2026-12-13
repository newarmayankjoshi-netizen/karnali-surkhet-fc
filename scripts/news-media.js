"use strict";

const VIDEO = {
  signings: ["Signings", "अनुबन्ध"],
  interviews: ["Interviews", "अन्तर्वार्ता"],
  club: ["Club introductions", "क्लब परिचय"],
  backstage: ["Behind the scenes", "पर्दापछाडि"],
  training: ["Training", "प्रशिक्षण"],
  highlights: ["Match highlights", "खेलका मुख्य झलक"],
  supporters: ["Supporter stories", "समर्थकका कथा"],
};
const GALLERY = {
  players: ["Player announcements", "खेलाडी घोषणा"],
  training: ["Training", "प्रशिक्षण"],
  events: ["Club events", "क्लब कार्यक्रम"],
  matchday: ["Matchday", "खेलको दिन"],
  supporters: ["Supporters", "समर्थक"],
  community: ["Community", "समुदाय"],
};
const YOUTUBE = /^[\w-]{11}$/;

function mediaTemplates({ both, esc, sizeAttrs, asset, fail }, data, articles) {
  const t = (en, ne) => both("span", esc(en), esc(ne));
  const title = (item) => t(item.title, item.title_ne);
  const heading = (en, ne) => both("h2", en, ne);
  const copy = (en, ne) => both("p", en, ne);
  const requireText = (item, keys, label) => {
    if (keys.some((key) => typeof item[key] !== "string" || !item[key].trim())) fail(`${label}: missing bilingual text or metadata`);
  };
  const covers = data.covers || {};
  for (const cover of Object.values(covers)) {
    requireText(cover, ["alt", "alt_ne"], "Section cover");
    asset(cover.src, "/img/", /\.(webp|png|jpe?g)$/i);
  }
  const bySlug = new Map(articles.map((a) => [a.slug, a]));
  const videoIds = new Set();
  for (const v of data.videos) {
    requireText(v, ["id", "title", "title_ne"], "Video");
    if (!/^[a-z0-9-]+$/.test(v.id) || videoIds.has(v.id) || !Object.hasOwn(VIDEO, v.category) ||
      (v.src ? v.youtube !== undefined : !YOUTUBE.test(v.youtube || "")) || !["portrait", "landscape"].includes(v.format)) fail(`Invalid video: ${v.id}`);
    if (v.src) asset(v.src, "/video/", /\.mp4$/i);
    videoIds.add(v.id);
    if (v.duration && !/^(?:\d+:)?\d{1,2}:[0-5]\d$/.test(v.duration)) fail(`Invalid duration: ${v.id}`);
    asset(v.thumbnail || covers[`tv-${v.category}`]?.src, "/img/", /\.(webp|png|jpe?g)$/i);
  }

  const photo = (p) => {
    if (p.article) {
      const a = bySlug.get(p.article);
      if (!a?.image) fail(`Gallery image is missing: ${p.article}`);
      return { src: a.image, alt: a.image_alt, alt_ne: a.image_alt_ne, caption: a.title, caption_ne: a.title_ne,
        credit: a.image_credit, credit_ne: a.image_credit_ne };
    }
    requireText(p, ["alt", "alt_ne", "caption", "caption_ne"], "Gallery photo");
    asset(p.src, "/img/", /\.(webp|png|jpe?g)$/i);
    return p;
  };
  const image = (src, alt = "", altNe = "", loading = "lazy") => `<img src="${esc(src)}" ${sizeAttrs(src)} alt="${esc(alt)}"${altNe ? ` data-alt-ne="${esc(altNe)}"` : ""} loading="${loading}" decoding="async">`;
  const coverImage = (key, loading) => {
    const cover = covers[key];
    return cover ? image(cover.src, cover.alt, cover.alt_ne, loading) : "";
  };
  const videoCard = (v) => `<article class="media-card media-video${v.featured ? " media-video-featured" : ""}" data-media-category="${v.category}">
    <a class="media-play" ${v.src ? `href="${esc(v.src)}"` : `href="https://www.youtube.com/watch?v=${v.youtube}" data-youtube="${v.youtube}"`} data-format="${v.format}">
      <span class="media-thumbnail">${v.thumbnail ? image(v.thumbnail) : coverImage(`tv-${v.category}`)}<span class="play-icon" aria-hidden="true">▶</span></span>
      ${title(v)} ${v.duration ? `<span class="media-duration">${esc(v.duration)}</span>` : ""}
    </a></article>`;
  const controls = (items, categories, label) => items.length
    ? `<label class="media-category" hidden>${label}<select><option value="all" data-ne="सबै">All</option>` +
      Object.entries(categories).filter(([key]) => items.some((item) => item.category === key))
        .map(([key, names]) => `<option value="${key}" data-ne="${esc(names[1])}">${esc(names[0])}</option>`).join("") + `</select></label>`
    : "";
  const section = (id, titleEn, titleNe, content) => `<section class="media-section" id="${id}">${heading(titleEn, titleNe)}${content}</section>`;

  const videoNotice = (videos) => videos.some(v => v.youtube)
    ? copy("Playing a YouTube video connects to YouTube.", "युट्युब भिडियो चलाउँदा युट्युबसँग जडान हुन्छ।") : "";
  function videoDialog() {
    return `<dialog class="media-dialog video-dialog" aria-labelledby="video-dialog-title">
      <div class="media-dialog-bar"><h2 id="video-dialog-title">KSFC TV</h2><button type="button" class="media-close">${t("Close", "बन्द गर्नुहोस्")}</button></div>
      <div class="video-frame"></div></dialog>`;
  }
  function index() {
    const videos = [...data.videos].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    const categoryCovers = Object.entries(VIDEO).filter(([category]) => covers[`tv-${category}`]).map(([category, names]) =>
      `<figure class="media-card"><div class="media-thumbnail">${coverImage(`tv-${category}`)}</div><figcaption>${t(...names)}</figcaption></figure>`).join("");
    const tv = section("ksfc-tv", "KSFC TV", "केएसएफसी टीभी",
      controls(videos, VIDEO, t("Video category", "भिडियो वर्ग")) +
      (videos.length ? videoNotice(videos) +
        `<div class="media-grid">${videos.map(videoCard).join("")}</div>${videoDialog()}`
        : copy("No videos are available yet.", "अहिलेसम्म कुनै भिडियो उपलब्ध छैन।") +
          (categoryCovers ? `<div class="media-grid">${categoryCovers}</div>` : "")));
    const galleries = data.galleries.map((g, i) => {
      requireText(g, ["title", "title_ne"], "Gallery");
      if (!Object.hasOwn(GALLERY, g.category) || !g.photos.length) fail(`Invalid gallery: ${g.title}`);
      const photos = g.photos.map(photo);
      const video = g.video;
      if (video) {
        requireText(video, ["caption", "caption_ne"], "Gallery video");
        asset(video.src, "/video/", /\.mp4$/i);
      }
      const clip = video ? `<figure class="media-card">
        <video controls playsinline preload="none" poster="${esc(photos[0].src)}" src="${esc(video.src)}" aria-labelledby="clip-${i}"></video>
        <figcaption id="clip-${i}">${t(video.caption, video.caption_ne)}</figcaption></figure>` : "";
      return `<section class="gallery-group" data-media-category="${g.category}"><h3>${title(g)}</h3><div class="media-grid">${photos.map((p) =>
        `<figure class="media-card"><a class="gallery-open" data-gallery="${i}" href="${esc(p.src)}">${image(p.src, p.alt, p.alt_ne)}</a>
         <figcaption>${t(p.caption, p.caption_ne)}${p.credit ? `<small>${t(p.credit, p.credit_ne || p.credit)}</small>` : ""}</figcaption></figure>`).join("")}${clip}</div></section>`;
    }).join("");
    const gallery = section("galleries", "Galleries", "तस्बिर सङ्ग्रह",
      controls(data.galleries, GALLERY, t("Gallery category", "तस्बिर सङ्ग्रहको वर्ग")) +
      (galleries || copy("No galleries are available yet.", "अहिलेसम्म कुनै तस्बिर सङ्ग्रह उपलब्ध छैन।")) +
      (galleries ? `<dialog class="media-dialog gallery-dialog" aria-labelledby="gallery-dialog-title">
       <div class="media-dialog-bar"><h2 id="gallery-dialog-title">${t("Galleries", "तस्बिर सङ्ग्रह")}</h2><button type="button" class="media-close">${t("Close", "बन्द गर्नुहोस्")}</button></div>
       <figure><figcaption aria-live="polite"></figcaption></figure>
       <div class="gallery-controls"><button type="button" data-step="-1">${t("Previous image", "अघिल्लो तस्बिर")}</button><span class="gallery-count"></span><button type="button" data-step="1">${t("Next image", "अर्को तस्बिर")}</button></div></dialog>` : ""));
    return tv + gallery + (data.pressEnabled === true ? pressSection() : "");
  }

  function pressSection() {
    const groups = [
      ["release", "Press releases", "प्रेस विज्ञप्ति", "No press releases are available yet.", "अहिलेसम्म कुनै प्रेस विज्ञप्ति उपलब्ध छैन।"],
      ["brand", "Brand assets", "ब्रान्ड सामग्री", "No brand downloads are available yet.", "अहिलेसम्म डाउनलोडका लागि कुनै ब्रान्ड सामग्री उपलब्ध छैन।"],
      ["kit", "Media kit", "मिडिया किट", "No media kit is available yet.", "अहिलेसम्म मिडिया किट उपलब्ध छैन।"],
    ];
    for (const p of data.press) {
      requireText(p, ["title", "title_ne"], "Press resource");
      if (!groups.some(([key]) => key === p.type)) fail(`Invalid press resource type: ${p.type}`);
      if (p.type === "brand" && p.file === "/crest.webp") {
        asset(p.file, "/", /\.webp$/);
      } else {
        asset(p.file, "/media/", /\.(pdf|png|jpe?g|webp|svg|zip)$/i);
      }
    }
    const resources = groups.map(([key, en, ne, emptyEn, emptyNe]) => {
      const docs = data.press.filter((p) => p.type === key);
      return `<div class="press-resource"><h3>${t(en, ne)}</h3>${docs.length
        ? `<ul>${docs.map((p) => `<li><a href="${esc(p.file)}" download>${title(p)}</a></li>`).join("")}</ul>`
        : copy(emptyEn, emptyNe)}</div>`;
    }).join("");
    return section("press", "Press centre", "प्रेस केन्द्र",
      `<div class="press-grid">${resources}<div class="press-resource"><h3>${t("Club information", "क्लब जानकारी")}</h3>
      <ul><li><a href="/club.html">${t("About the club", "क्लबको परिचय")}</a></li><li><a href="/owners.html">${t("Club leadership", "क्लब नेतृत्व")}</a></li>
      <li><a href="/contact.html">${t("Media enquiries", "मिडिया सोधपुछ")}</a></li></ul></div>
      <div class="press-resource"><h3>${t("Media accreditation", "मिडिया मान्यता")}</h3>${copy("Accreditation applications are currently closed.", "मिडिया मान्यताका लागि आवेदन हाल बन्द छन्।")}</div></div>`);
  }

  function breaking() {
    const b = data.breaking;
    if (!b?.enabled) return "";
    const a = bySlug.get(b.article);
    if (!a) fail("Breaking news needs an existing article slug");
    return `<aside class="news-breaking"><strong>${t("Breaking news", "ताजा खबर")}</strong> <a href="news/${a.slug}.html">${title(a)}</a></aside>`;
  }

  function articleVideo(id) {
    if (!id) return "";
    const video = data.videos.find((v) => v.id === id);
    if (!video) fail(`Article uses an unregistered video: ${id}`);
    return videoNotice([video]) + videoCard(video) + videoDialog();
  }

  return { index, breaking, articleVideo, coverImage, pressEnabled: data.pressEnabled === true };
}

module.exports = { mediaTemplates };
