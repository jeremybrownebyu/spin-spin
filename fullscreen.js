// Full screen for the web games. Browsers only allow it from a tap, click or key press, so the
// game goes full screen on the player's first one. After that it is up to the player: whenever
// the page isn't full screen, a small button on the edge offers it.
// Does nothing where the browser can't do it (iPhones) or the game was opened from the Home Screen.
// Options, set before this script: window.FULLSCREEN = { landscape: true, place: "left:8px;bottom:8px" }
(() => {
  const opts = window.FULLSCREEN || {}, root = document.documentElement;
  const req = root.requestFullscreen || root.webkitRequestFullscreen;
  const allowed = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  const app = navigator.standalone || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
  if (!req || !allowed || app) return;
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

  let asking = false;
  async function enter() {
    if (isFull() || asking) return;
    asking = true;
    try {
      await req.call(root, { navigationUI: "hide" });
      // Chrome and Edge: Esc keeps working as the game's pause key; holding it leaves full screen.
      navigator.keyboard?.lock?.(["Escape"])?.catch(() => {});
      if (opts.landscape) screen.orientation?.lock?.("landscape")?.catch(() => {});
    } catch { /* not allowed this time; the next tap or the button tries again */ }
    asking = false;
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "fullscreen-btn";
  btn.tabIndex = -1;
  btn.title = "Full screen";
  btn.setAttribute("aria-label", "Full screen");
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" style="display:block;margin:auto"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
  btn.style.cssText = "all:unset;box-sizing:border-box;position:fixed;z-index:2147483647;width:38px;height:38px;display:flex;" +
    "border-radius:8px;background:rgba(10,14,24,.55);color:#fff;opacity:.75;cursor:pointer;touch-action:manipulation;" +
    (opts.place || "right:max(6px,env(safe-area-inset-right));top:calc(50% - 19px)");
  // Keep the press away from the game, and the keyboard focus on it.
  for (const n of ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend"])
    btn.addEventListener(n, e => { e.stopPropagation(); if (n === "mousedown") e.preventDefault(); });
  btn.addEventListener("click", e => { e.stopPropagation(); enter(); });

  const FIRST = ["pointerup", "touchend", "click", "keydown"];
  function first(e) {
    if (!e.isTrusted || navigator.userActivation?.isActive === false) return; // a click made by code doesn't count
    const t = e.target instanceof Element ? e.target : null;
    if (t && t.closest("#fullscreen-btn, input, textarea, select, a[href]")) return;
    if (e.type === "keydown" && (e.repeat || e.ctrlKey || e.altKey || e.metaKey || /^(Escape|Tab|Shift|Control|Alt|Meta|F\d+)$/.test(e.key))) return;
    enter();
  }
  function changed() {
    if (isFull()) for (const n of FIRST) removeEventListener(n, first, true); // only once: leaving is the player's choice
    btn.style.display = isFull() ? "none" : "flex";
  }
  for (const n of FIRST) addEventListener(n, first, true);
  for (const n of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(n, changed);
  const add = () => { document.body.append(btn); changed(); };
  if (document.body) add(); else addEventListener("DOMContentLoaded", add);
})();
