/* countdown.js: league start countdown on matches.html.
   The target time is in the page (data-start on #league-countdown), in Nepal time.
   Without JavaScript the page still shows the start date; the countdown boxes stay hidden. */
(() => {
  const box = document.getElementById("league-countdown");
  if (!box) return;
  const target = Date.parse(box.dataset.start);
  if (Number.isNaN(target)) return;
  const units = box.querySelector(".cd-units");
  const done = box.querySelector(".cd-done");
  const nums = {};
  box.querySelectorAll("[data-unit]").forEach((el) => { nums[el.dataset.unit] = el; });
  const NE_DIGITS = "०१२३४५६७८९";
  const show = (n, pad) => {
    const s = pad ? String(n).padStart(2, "0") : String(n);
    return document.documentElement.lang === "ne" ? s.replace(/\d/g, (d) => NE_DIGITS[d]) : s;
  };
  let timer = 0;
  const tick = () => {
    const left = Math.floor((target - Date.now()) / 1000);
    if (left <= 0) {
      units.hidden = true;
      done.hidden = false;
      clearInterval(timer);
      return;
    }
    nums.days.textContent = show(Math.floor(left / 86400), false);
    nums.hours.textContent = show(Math.floor(left / 3600) % 24, true);
    nums.minutes.textContent = show(Math.floor(left / 60) % 60, true);
    nums.seconds.textContent = show(left % 60, true);
  };
  units.hidden = false;
  tick();
  if (units.hidden === false) timer = setInterval(tick, 1000);
  document.addEventListener("ksfc:lang-applied", tick);
})();
