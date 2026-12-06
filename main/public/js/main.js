/* ═══════════════════════════════════════════════════════════════════
   main.js — loader curtain, headline reveal, smooth scroll, parallax
   Vanilla ES modules. No animation library.
   ═══════════════════════════════════════════════════════════════════ */

import { createFluidHero } from "./fluid-hero.js";
import "./wallet-widget.js";

const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(hover: none)").matches;

/* ───────────────────────── tiny tween engine ─────────────────────────
   Enough to express the reference's GSAP timeline: absolute start times,
   per-item stagger, power4 easings.                                     */

const ease = {
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};

const tweens = [];
let ticking = false;

function tick(now) {
  let alive = false;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    const t = (now - tw.start) / tw.duration;
    if (t < 0) { alive = true; continue; }
    if (t >= 1) {
      tw.onUpdate(1);
      tweens.splice(i, 1);
      tw.onComplete && tw.onComplete();
      continue;
    }
    tw.onUpdate(tw.ease(t));
    alive = true;
  }
  ticking = alive;
  if (alive) requestAnimationFrame(tick);
}

function tween({ delay = 0, duration, ease: easing = ease.outQuart, onUpdate, onComplete }) {
  tweens.push({ start: performance.now() + delay, duration, ease: easing, onUpdate, onComplete });
  if (!ticking) { ticking = true; requestAnimationFrame(tick); }
}

/* GSAP's `from: "center"` stagger: delay grows with distance from the middle */
function centerStagger(index, total, each) {
  return Math.abs(index - (total - 1) / 2) * each;
}

/* ═══════════════════════ 1. loader — "sounding" ═══════════════════════
   The screen is the sea surface, split at a waterline.
     0     instrumentation labels settle into the four corners
     120   the waterline draws itself out from the centre
     320   VELA surfaces from under the line, glyph by glyph
     420   the gauge runs the line while the depth counts to 090 m
     2200  the wordmark sinks back under
     2700  the surface parts, bottom half first
*/

const T_META = 0;
const T_RULE = 120;
const T_MARK = 320;
const T_GAUGE = 420;
const T_SINK = 2200;
const T_META_OUT = 2250;
const T_SPLIT = 2700;
const PROGRESS_TARGET = 100;

function buildLoader() {
  const loading = document.getElementById("loading");
  if (!loading) return { done: Promise.resolve(), curtainLift: 0 };

  if (reduceMotion) {
    loading.remove();
    return { done: Promise.resolve(), curtainLift: 0 };
  }

  const mark = loading.querySelector("[data-loading-mark]");
  const glyphs = [...mark.textContent.trim()].map((ch) => {
    const span = document.createElement("span");
    span.textContent = ch;
    span.style.transform = "translateY(100%)";
    return span;
  });
  mark.textContent = "";
  glyphs.forEach((g) => mark.appendChild(g));

  const rules = [...loading.querySelectorAll("[data-loading-rule]")];
  const metas = [...loading.querySelectorAll("[data-loading-meta]")];
  const gauge = loading.querySelector("[data-loading-gauge]");
  const depth = loading.querySelector("[data-loading-depth]");
  const rise = loading.querySelector("[data-loading-rise]");
  const top = loading.querySelector("[data-loading-top]");
  const bottom = loading.querySelector("[data-loading-bottom]");

  /* 1 — the corner instrumentation settles in */
  metas.forEach((el, i) => tween({
    delay: T_META + i * 60,
    duration: 700,
    ease: ease.outQuart,
    onUpdate: (p) => {
      el.style.opacity = p;
      el.style.transform = `translateY(${(8 * (1 - p)).toFixed(2)}px)`;
    },
  }));

  /* 2 — the waterline draws out from the centre in both halves */
  rules.forEach((el) => tween({
    delay: T_RULE,
    duration: 1000,
    ease: ease.inOutQuart,
    onUpdate: (p) => { el.style.transform = `scaleX(${p})`; },
  }));

  /* 3 — the wordmark surfaces, the read-out with it */
  const surfacing = [...glyphs, rise];
  surfacing.forEach((g, i) => tween({
    delay: T_MARK + i * 40,
    duration: 1300,
    ease: ease.outQuart,
    onUpdate: (p) => { g.style.transform = `translateY(${100 * (1 - p)}%)`; },
  }));

  /* 4 — the sounding: gauge and depth read-out run together */
  tween({
    delay: T_GAUGE,
    duration: 1700,
    ease: ease.inOutQuad,
    onUpdate: (p) => {
      gauge.style.transform = `scaleX(${p})`;
      depth.textContent = String(Math.round(p * PROGRESS_TARGET)).padStart(3, "0");
    },
  });

  /* 5 — the wordmark goes back under, the instrumentation fades */
  surfacing.forEach((g, i) => tween({
    delay: T_SINK + i * 30,
    duration: 850,
    ease: ease.inOutQuart,
    onUpdate: (p) => { g.style.transform = `translateY(${100 * p}%)`; },
  }));
  metas.forEach((el) => tween({
    delay: T_META_OUT,
    duration: 450,
    ease: ease.inOutQuart,
    onUpdate: (p) => { el.style.opacity = 1 - p; },
  }));

  /* 6 — the surface parts; the water falls a beat before the sky lifts */
  let lastEnd = 0;
  [[bottom, 100, 0], [top, -100, 80]].forEach(([panel, to, offset]) => {
    const delay = T_SPLIT + offset;
    lastEnd = Math.max(lastEnd, delay + 1300);
    tween({
      delay,
      duration: 1300,
      ease: ease.inOutQuart,
      onUpdate: (p) => { panel.style.transform = `translate3d(0, ${(to * p).toFixed(2)}%, 0)`; },
    });
  });

  const done = new Promise((resolve) => {
    setTimeout(() => { loading.classList.add("is-done"); resolve(); }, lastEnd + 40);
  });

  return { done, curtainLift: T_SPLIT };
}

/* ═══════════════════════ 2. headline reveal ═══════════════════════
   Every glyph gets its own overflow mask; alternating glyphs enter
   from opposite directions, 20ms apart, power4.out over 1.6s.       */

function splitTitle(el) {
  const text = el.dataset.pageTitle || el.textContent;
  el.textContent = "";
  const shows = [];
  [...text].forEach((ch) => {
    const hide = document.createElement("span");
    hide.className = ch === " " ? "hide u-space" : "hide";
    const show = document.createElement("span");
    show.className = "show";
    show.textContent = ch === " " ? "" : ch;
    hide.appendChild(show);
    el.appendChild(hide);
    shows.push(show);
  });
  return shows;
}

function buildTitle() {
  const targets = [...document.querySelectorAll("[data-page-title]")];
  const groups = targets.map(splitTitle);

  /* mirror the CSS rule: every second mask enters from below */
  groups.forEach((shows) => {
    shows.forEach((show, i) => {
      show.dataset.from = (shows.length - i) % 2 === 0 ? "100" : "-100";
      show.style.transform = `translateY(${show.dataset.from}%)`;
    });
  });

  return (startDelay) => {
    if (reduceMotion) {
      groups.flat().forEach((s) => { s.style.transform = "translateY(0%)"; });
      return;
    }
    groups.forEach((shows) => {
      shows.forEach((show, i) => {
        const from = Number(show.dataset.from);
        tween({
          delay: startDelay + i * 20,
          duration: 1600,
          ease: ease.outQuart,
          onUpdate: (p) => { show.style.transform = `translateY(${from * (1 - p)}%)`; },
          onComplete: () => { show.style.willChange = "auto"; },
        });
      });
    });
  };
}

/* ═══════════════════════ 3. navbar ═══════════════════════
   The bar settles in after the curtain parts, and owns the mobile panel.   */

function buildNavbar() {
  const bar = document.querySelector("[data-nav-reveal]");
  const toggle = document.querySelector("[data-nav-toggle]");
  const panel = document.querySelector("[data-nav-panel]");
  const close = document.querySelector("[data-nav-close]");

  /* — mobile panel — */
  if (toggle && panel) {
    let open = false;
    let lastFocus = null;

    /* the page scrolls through a transformed wrapper, so locking `overflow`
       would fight the virtual scroll; swallow the scroll gestures instead */
    const swallow = (event) => event.preventDefault();

    const setOpen = (next) => {
      if (next === open) return;
      open = next;
      toggle.setAttribute("aria-expanded", String(open));

      if (open) {
        lastFocus = document.activeElement;
        panel.hidden = false;
        requestAnimationFrame(() => panel.classList.add("is-open"));
        window.addEventListener("wheel", swallow, { passive: false });
        window.addEventListener("touchmove", swallow, { passive: false });
        (close || panel).focus({ preventScroll: true });
      } else {
        panel.classList.remove("is-open");
        window.removeEventListener("wheel", swallow);
        window.removeEventListener("touchmove", swallow);
        const hide = () => { panel.hidden = true; };
        panel.addEventListener("transitionend", hide, { once: true });
        setTimeout(hide, 500); /* in case the transition never fires */
        lastFocus && lastFocus.focus({ preventScroll: true });
      }
    };

    toggle.addEventListener("click", () => setOpen(true));
    close && close.addEventListener("click", () => setOpen(false));
    panel.addEventListener("click", (e) => {
      if (e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
    /* the panel only exists below the breakpoint */
    window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => {
      if (e.matches) setOpen(false);
    });
  }

  /* — reveal — */
  if (!bar) return () => {};
  bar.style.opacity = "0";
  bar.style.transform = "translateY(-10px)";

  return (startDelay) => {
    if (reduceMotion) {
      bar.style.opacity = "";
      bar.style.transform = "";
      return;
    }
    tween({
      delay: startDelay,
      duration: 1100,
      ease: ease.outQuart,
      onUpdate: (p) => {
        bar.style.opacity = p;
        bar.style.transform = `translateY(${(-10 * (1 - p)).toFixed(2)}px)`;
      },
      onComplete: () => { bar.style.opacity = ""; bar.style.transform = ""; },
    });
  };
}

/* ═══════════════════════ 4. scroll reveals ═══════════════════════
   Fade up 20px as each element crosses into view, once. Siblings that come
   into view together are staggered so a row of cards reads left-to-right.  */

function initReveals() {
  const targets = [...document.querySelectorAll("[data-reveal]")];
  if (!targets.length) return;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  let batch = [];
  let flush = 0;

  const play = (el, delay) => tween({
    delay,
    duration: 900,
    ease: ease.outQuart,
    onUpdate: (p) => {
      el.style.opacity = p;
      el.style.transform = `translateY(${(20 * (1 - p)).toFixed(2)}px)`;
    },
    /* the resting CSS state for [data-reveal] is *hidden*, so hand off to a
       revealed class before clearing the inline styles */
    onComplete: () => {
      el.classList.add("is-revealed");
      el.style.opacity = "";
      el.style.transform = "";
    },
  });

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      io.unobserve(entry.target);
      batch.push(entry.target);
    }
    if (!batch.length) return;
    clearTimeout(flush);
    flush = setTimeout(() => {
      batch.forEach((el, i) => play(el, i * 110));
      batch = [];
    }, 40);
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.15 });

  targets.forEach((el) => io.observe(el));
}

/* — the statement's words are subdued until the scroll passes them, then
     turn to ink one at a time — */

function initWordHighlight() {
  const leads = [...document.querySelectorAll("[data-word-highlight]")];
  if (!leads.length) return;

  for (const lead of leads) {
    const source = lead.textContent.replace(/\s+/g, " ").trim();
    lead.textContent = "";
    const words = source.split(" ").map((word, i, arr) => {
      const w = document.createElement("span");
      w.className = "w";
      w.textContent = i < arr.length - 1 ? word + " " : word;
      lead.appendChild(w);
      return w;
    });

    if (reduceMotion) {
      words.forEach((w) => w.classList.add("is-lit"));
      continue;
    }

    let lit = -1;
    const update = () => {
      const r = lead.getBoundingClientRect();
      /* 0 while the paragraph still sits low in the viewport, 1 once it has
         risen past the upper third — so the words light as you scroll it up */
      const from = window.innerHeight * 0.85;
      const to = window.innerHeight * 0.3;
      const p = (from - r.top) / Math.max(1, from - to + r.height);
      const n = Math.round(Math.min(Math.max(p, 0), 1) * words.length);
      if (n === lit) return;
      lit = n;
      words.forEach((w, i) => w.classList.toggle("is-lit", i < n));
    };

    let running = false;
    let rafId = 0;
    const loop = () => { rafId = requestAnimationFrame(loop); update(); };
    new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        if (!running) { running = true; rafId = requestAnimationFrame(loop); }
      } else {
        running = false;
        cancelAnimationFrame(rafId);
      }
    }, { rootMargin: "20% 0px" }).observe(lead);
    update();
  }
}

/* — the CTA heading arrives oversized and settles to its real size —
     Taken from the reference, where the wrapper runs scale(2) down to 1 as
     the section comes up the screen. */

function initCtaTitle() {
  const el = document.querySelector("[data-cta-scale]");
  if (!el) return;
  const sec = el.closest(".p-cta");
  if (!sec) return;

  if (reduceMotion) { el.style.transform = "none"; return; }

  let painted = null;
  const update = () => {
    const top = sec.getBoundingClientRect().top;
    /* 0 with the section's top at the bottom of the viewport,
       1 once it has risen a fifth of a screen past the top */
    const from = window.innerHeight;
    const to = -window.innerHeight * 0.2;
    const p = Math.min(Math.max((from - top) / (from - to), 0), 1);
    const scale = 2 - p;
    if (painted !== null && Math.abs(scale - painted) < 0.002) return;
    painted = scale;
    el.style.transform = `scale(${scale.toFixed(4)})`;
  };
  update();

  let running = false, rafId = 0;
  const loop = () => { rafId = requestAnimationFrame(loop); update(); };
  new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      if (!running) { running = true; rafId = requestAnimationFrame(loop); }
    } else {
      running = false;
      cancelAnimationFrame(rafId);
    }
  }, { rootMargin: "30% 0px" }).observe(sec);
}

/* — testimonials: the heading is held at the middle of the viewport while the
     column of voices scrolls past it, each line printing in character by
     character between the moment its top crosses the centre and the moment
     its bottom does — the range the reference uses verbatim.  A hairline runs
     down the split with a star pinned to the centre. — */

function initQuotes() {
  const sec = document.querySelector("[data-quotes]");
  if (!sec) return;
  const aside = sec.querySelector("[data-quotes-aside]");
  const line = sec.querySelector("[data-spine-line]");
  const star = sec.querySelector("[data-spine-star]");
  const prints = [...sec.querySelectorAll("[data-print], [data-print-icons]")];
  if (!aside || !prints.length) return;

  /* a run is whatever prints one unit at a time: the stars of a rating, or
     one span per character of a line — the latter kept inside a per-word
     wrapper so a half-printed word never breaks across a line */
  const runs = prints.map((el) => {
    if (el.hasAttribute("data-print-icons")) {
      return { el, chars: [...el.children], lit: 0 };
    }
    const chars = [];
    const parts = el.textContent.split(/(\s+)/);
    el.textContent = "";
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(part)); continue; }
      const word = document.createElement("span");
      word.setAttribute("data-print-word", "");
      for (const ch of part) {
        const c = document.createElement("span");
        c.textContent = ch;
        word.appendChild(c);
        chars.push(c);
      }
      el.appendChild(word);
    }
    return { el, chars, lit: 0 };
  });

  if (reduceMotion) {
    for (const run of runs) {
      for (const c of run.chars) c.classList.add("is-lit");
      run.lit = run.chars.length;
    }
  }

  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /* the heading is only held at the centre while it has a column of its own;
     stacked on one column it would ride down over the voices */
  const split = window.matchMedia("(min-width: 768px)");

  let asideTy = 0, starTy = 0, spine = -1;

  function update() {
    const r = sec.getBoundingClientRect();
    const mid = window.innerHeight / 2;

    /* the hairline and its star grow in once the section owns the centre of
       the screen and retract as it hands it back */
    const s = Math.min(
      clamp01((mid - r.top) / mid),
      clamp01((r.bottom - mid) / mid)
    );
    const eased = easeOut(s);
    if (Math.abs(eased - spine) > 0.002) {
      spine = eased;
      if (line) line.style.transform = `scaleY(${eased.toFixed(3)})`;
      if (star) {
        star.style.transform =
          `translateY(${starTy.toFixed(1)}px) scale(${eased.toFixed(3)})`;
      }
    }

    /* hold the heading — and the star — at the middle of the viewport for as
       long as the section still has room for them */
    const pin = (el, ty, height) => {
      const base = el.getBoundingClientRect().top - ty;         // untransformed
      const room = r.height - (base - r.top) - height;
      return Math.min(Math.max(mid - height / 2 - base, 0), Math.max(room, 0));
    };

    const nextAside = split.matches ? pin(aside, asideTy, aside.offsetHeight) : 0;
    if (Math.abs(nextAside - asideTy) > 0.5) {
      asideTy = nextAside;
      aside.style.transform = asideTy
        ? `translateY(${asideTy.toFixed(1)}px)`
        : "";
    }
    if (star) {
      const sh = star.offsetHeight;
      const nextStar = pin(star, starTy, sh);
      if (Math.abs(nextStar - starTy) > 0.5) {
        starTy = nextStar;
        star.style.transform =
          `translateY(${starTy.toFixed(1)}px) scale(${spine.toFixed(3)})`;
      }
    }

    /* the print head: a line is dim above the centre, lit below it */
    for (const run of runs) {
      const b = run.el.getBoundingClientRect();
      if (b.height === 0) continue;
      /* a one-line row is too short to print over its own height alone —
         a floor keeps the star rating and the attribution legible */
      const p = clamp01((mid - b.top) / Math.max(b.height, 44));
      const want = Math.round(p * run.chars.length);
      if (want === run.lit) continue;
      if (want > run.lit) {
        for (let i = run.lit; i < want; i++) run.chars[i].classList.add("is-lit");
      } else {
        for (let i = run.lit - 1; i >= want; i--) run.chars[i].classList.remove("is-lit");
      }
      run.lit = want;
    }
  }

  update();
  if (reduceMotion) return;

  let running = false, rafId = 0;
  const loop = () => { rafId = requestAnimationFrame(loop); update(); };
  new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      if (!running) { running = true; rafId = requestAnimationFrame(loop); }
    } else {
      running = false;
      cancelAnimationFrame(rafId);
    }
  }, { rootMargin: "20% 0px" }).observe(sec);

  window.addEventListener("resize", update, { passive: true });
  split.addEventListener("change", update);
}

/* — FAQ accordion: one open at a time, height animated by the panel's own
     content rather than a hard-coded max-height — */

function initFaq() {
  const items = [...document.querySelectorAll(".c-faq__item")];
  if (!items.length) return;

  const rows = items.map((item) => ({
    trigger: item.querySelector(".c-faq__trigger"),
    panel: item.querySelector(".c-faq__panel"),
  })).filter((r) => r.trigger && r.panel);

  const setOpen = (row, open) => {
    row.trigger.setAttribute("aria-expanded", String(open));
    row.panel.classList.toggle("is-open", open);
  };

  rows.forEach((row) => {
    setOpen(row, false);
    row.trigger.addEventListener("click", () => {
      const willOpen = row.trigger.getAttribute("aria-expanded") !== "true";
      rows.forEach((other) => setOpen(other, other === row && willOpen));
    });
  });
}

/* — the CTA's background loop: never plays for reduced motion, and only
     while it is actually on screen — */

function initCtaVideo() {
  const video = document.querySelector("[data-cta-video]");
  if (!video) return;

  if (reduceMotion) {
    video.removeAttribute("autoplay");
    video.pause();
    return;   /* the poster frame stands in */
  }

  const io = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      /* a rejected play() is not an error worth surfacing — some browsers
         refuse until the page has been interacted with */
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } else {
      video.pause();
    }
  }, { rootMargin: "200px 0px" });
  io.observe(video);
}

/* — the metric staircase collapses as the row scrolls past —

   Each pair starts lifted to its rung and falls until it is caught on a line
   across the middle of the viewport, so they land on a shared baseline one at
   a time, tallest first. Fitted from the reference:

     offset_i = min(70 + i·151.25,  rowBottom − viewportMiddle)   floored at 60

   which reproduces every frame sampled off it.                              */

const METRIC = { floor: 60, start: 70, step: 151.25, catch: 0.5, clear: 48 };

function initMetrics() {
  const row = document.querySelector("[data-metrics]");
  if (!row) return;
  const pairs = [...row.querySelectorAll("[data-metric]")];
  if (!pairs.length) return;

  const stacked = () => window.matchMedia("(max-width: 767px)").matches;
  let painted = null;

  /* The fitted step is in px while the statement above is set in rem, which
     tracks the viewport. On narrower screens the top rung would climb into
     the statement, so the step shrinks to the room actually there, keeping
     METRIC.clear px under the statement. Where it fits, the step is the
     reference's own. */
  const lead = row.closest(".p-statement")?.querySelector("[data-word-highlight]");
  const lifts = pairs.map(() => 0);
  let starts = [];
  let topRung = 0;
  function fit() {
    let step = METRIC.step;
    if (lead) {
      const leadBottom = lead.getBoundingClientRect().bottom;
      for (let i = 1; i < pairs.length; i++) {
        const home = pairs[i].getBoundingClientRect().top + lifts[i]; /* untransformed */
        const room = home - leadBottom - METRIC.clear - (METRIC.start - METRIC.floor);
        step = Math.min(step, room / i);
      }
    }
    step = Math.max(step, 0);
    starts = pairs.map((_, i) => METRIC.start + i * step);
    topRung = starts[starts.length - 1];
  }
  fit();

  function update() {
    if (reduceMotion || stacked()) {
      if (painted !== "flat") {
        pairs.forEach((el, i) => { el.style.transform = ""; lifts[i] = 0; });
        painted = "flat";
      }
      return;
    }
    const r = row.getBoundingClientRect();
    const line = window.innerHeight * METRIC.catch;
    const ceiling = Math.min(Math.max(r.bottom - line, METRIC.floor), topRung);
    if (painted !== null && painted !== "flat" && Math.abs(ceiling - painted) < 0.5) return;
    painted = ceiling;

    for (let i = 0; i < pairs.length; i++) {
      const lift = Math.min(starts[i], ceiling) - METRIC.floor;
      lifts[i] = lift;
      pairs[i].style.transform = `translate3d(0, ${-lift.toFixed(1)}px, 0)`;
    }
  }

  update();
  if (reduceMotion) return;

  let running = false;
  let rafId = 0;
  const loop = () => { rafId = requestAnimationFrame(loop); update(); };
  const start = () => { if (!running) { running = true; rafId = requestAnimationFrame(loop); } };
  const stop = () => { running = false; cancelAnimationFrame(rafId); };

  let onScreen = false;
  const sync = () => (onScreen && !document.hidden ? start() : stop());
  new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
    sync();
  }, { rootMargin: "100px 0px" }).observe(row);
  document.addEventListener("visibilitychange", sync);
  const refit = () => { fit(); painted = null; update(); };
  window.addEventListener("resize", refit, { passive: true });
  /* the statement's height is only final once its webfont has arrived */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
}

/* ═══════════════════════ 5. gallery ring ═══════════════════════
   Nine frames on a tilted ellipse, turned by the scroll position: the ring
   makes one full revolution over the section's travel through the viewport,
   so every frame comes to the front exactly once on the way past.

   Geometry is the reference's, recovered by fitting its live transforms:
     x = Rx·sinθ,  y = Ry·cosθ,  d = (cosθ+1)/2
     scale = 0.8 + 0.2·d,  z-index = round(100·d)
*/

const RING = {
  radiusX: 508,
  radiusY: 237,
  scaleMin: 0.8,
  scaleRange: 0.2,
  turns: 1,          /* revolutions across the section's full travel */
  dragPerPx: 0.0032, /* radians of ring per pixel dragged */
  friction: 0.94,    /* inertia decay, per 60fps frame */
};

function initGallery() {
  const stage = document.querySelector("[data-gallery]");
  const ring = document.querySelector("[data-gallery-ring]");
  if (!stage || !ring) return;

  const frames = [...ring.querySelectorAll("[data-frame]")];
  if (!frames.length) return;

  const step = (Math.PI * 2) / frames.length;
  let scrollAngle = 0;
  let dragAngle = 0;
  let velocity = 0;
  let dragging = false;
  let pointerId = null;
  let lastX = 0;
  let painted = null;

  /* the ring is laid out in px, so shrink it to fit the stage — by width, and
     now also by height, since the section is a viewport tall and the space
     left over after the padding varies with the screen */
  let scaleFactor = 1;
  const measure = () => {
    /* offsetWidth/Height, not the rect: the frames carry a scale transform.
       The ring's full width is both radii plus one card, so fit the radii to
       what is left once a card is taken off; the cards do not shrink with
       the ring, and on a phone a fixed 1320px basis ran past the edges */
    const cardW = frames[0].offsetWidth || 312;
    const byWidth = (stage.clientWidth - cardW) / (RING.radiusX * 2);
    const cardH = frames[0].offsetHeight || 312;
    const byHeight = (stage.clientHeight - cardH) / (RING.radiusY * 2);
    scaleFactor = Math.max(0.15, Math.min(1, byWidth, byHeight));
  };
  measure();

  /* The ring turns across the section's whole journey through the viewport:
     0 as its top edge reaches the bottom of the screen, 1 once its bottom edge
     has cleared the top. It therefore keeps moving the entire time the gallery
     is visible, rather than finishing while it is still on screen. */
  function readScroll() {
    const r = stage.getBoundingClientRect();
    const travel = window.innerHeight + r.height;
    const p = travel > 0 ? (window.innerHeight - r.top) / travel : 0;
    scrollAngle = -Math.min(Math.max(p, 0), 1) * Math.PI * 2 * RING.turns;
  }

  function render() {
    const angle = scrollAngle + dragAngle;
    if (painted !== null && Math.abs(angle - painted) < 0.0004) return;
    painted = angle;

    for (let i = 0; i < frames.length; i++) {
      const theta = angle + i * step;
      const cos = Math.cos(theta);
      const depth = (cos + 1) / 2;
      const x = RING.radiusX * scaleFactor * Math.sin(theta);
      const y = RING.radiusY * scaleFactor * cos;
      const scale = RING.scaleMin + RING.scaleRange * depth;
      const el = frames[i];
      el.style.transform =
        `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      el.style.zIndex = String(Math.round(100 * depth));
    }
  }

  /* — drag adds an offset on top of the scroll position — */
  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragging = true;
    pointerId = event.pointerId;
    lastX = event.clientX;
    velocity = 0;
    stage.classList.add("is-dragging");
    stage.setPointerCapture(pointerId);
  });

  stage.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
    const delta = (event.clientX - lastX) * RING.dragPerPx;
    lastX = event.clientX;
    dragAngle += delta;
    velocity = delta;
    render();
  });

  const endDrag = (event) => {
    if (!dragging || (event && event.pointerId !== pointerId)) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    if (pointerId !== null && stage.hasPointerCapture(pointerId)) {
      stage.releasePointerCapture(pointerId);
    }
    pointerId = null;
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  /* — loop — */
  let running = false;
  let rafId = 0;
  let last = performance.now();

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;

    readScroll();
    if (!dragging && velocity !== 0) {
      if (Math.abs(velocity) > 0.00002) {
        dragAngle += velocity;
        velocity *= Math.pow(RING.friction, dt * 60);
      } else {
        velocity = 0;
      }
    }
    render();
  }

  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  };
  const stop = () => { running = false; cancelAnimationFrame(rafId); };

  readScroll();
  render();

  if (reduceMotion) return;   /* laid out, but never turns on its own */

  let onScreen = false;
  const sync = () => (onScreen && !document.hidden ? start() : stop());
  const io = new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
    sync();
  }, { threshold: 0 });
  io.observe(stage);
  document.addEventListener("visibilitychange", sync);

  const remeasure = () => { measure(); readScroll(); painted = null; render(); };
  window.addEventListener("resize", remeasure, { passive: true });
  /* the stage is a flex child of a viewport-tall section, so its height is not
     final at boot — re-fit whenever it actually resolves */
  new ResizeObserver(remeasure).observe(stage);
}

/* ═══════════════════════ 6. background settle ═══════════════════════
   scale 1.3 -> 1 and brightness 1.2 -> 1 as the curtain clears.       */

function settleBackground(delay) {
  const bg = document.querySelector("[data-mv-bg]");
  if (!bg) return;
  if (reduceMotion) {
    bg.style.transform = "none";
    bg.style.filter = "none";
    return;
  }
  tween({
    delay,
    duration: 1200,
    ease: ease.outQuart,
    onUpdate: (p) => {
      bg.style.transform = `scale(${1.3 + (1 - 1.3) * p})`;
      bg.style.filter = `brightness(${1.2 + (1 - 1.2) * p})`;
    },
    onComplete: () => { bg.style.willChange = "auto"; },
  });
}

/* ═══════════════════════ 7. smooth scroll + parallax ═══════════════════════
   A Lenis-style virtual scroll: the page keeps its native scrollbar via a
   spacer, and the content is translated toward the scroll position with a
   frame-rate-independent lerp.                                             */

const PARALLAX_START = 10;   /* px of scroll before the shift begins */
const PARALLAX_END = 1410;   /* px over which it completes           */
const PARALLAX_AMOUNT = 0.3; /* fraction of the layer's own height   */

function initScroll() {
  const scroller = document.getElementById("scroll");
  const spacer = document.getElementById("scroll-spacer");
  const webgl = document.getElementById("webgl");
  if (!scroller || !spacer) return;

  const native = isTouch || reduceMotion;
  if (native) root.classList.add("is-native-scroll");

  let current = 0;
  let target = 0;
  let lastParallax = null;

  function measure() {
    if (!native) spacer.style.height = `${scroller.scrollHeight}px`;
  }

  function applyParallax(y) {
    if (!webgl) return;
    const p = Math.min(Math.max((y - PARALLAX_START) / (PARALLAX_END - PARALLAX_START), 0), 1);
    const shift = Math.round(p * PARALLAX_AMOUNT * 1000) / 10; /* % with 1 decimal */
    if (shift === lastParallax) return;
    lastParallax = shift;
    webgl.style.transform = `translate3d(0, ${shift}%, 0)`;
  }

  if (native) {
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; applyParallax(window.scrollY); });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    applyParallax(window.scrollY);
    return { measure };
  }

  let lastTime = performance.now();
  let rendered = null;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    target = window.scrollY;
    /* frame-rate-independent easing, equivalent to lerp 0.1 at 60fps */
    const factor = 1 - Math.pow(1 - 0.1, dt * 60);
    current += (target - current) * factor;
    if (Math.abs(target - current) < 0.05) current = target;

    /* at rest the lerp keeps producing the same value; writing it every frame
       costs a style recalc and a composite for nothing */
    if (rendered === null || Math.abs(current - rendered) > 0.01) {
      rendered = current;
      scroller.style.transform = `translate3d(0, ${(-current).toFixed(2)}px, 0)`;
      applyParallax(current);
    }
  }
  requestAnimationFrame(loop);

  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(scroller);

  return { measure };
}

/* ═══════════════════════ 8. in-page navigation ═══════════════════════
   The page scrolls through a fixed, translated wrapper, so the browser's own
   anchor jump cannot reach a section. Resolve the target's offset inside the
   wrapper and scroll the window there instead; the virtual scroll then eases
   toward it. The nav pill for the section on screen is marked current.   */

function initAnchors() {
  const scroller = document.getElementById("scroll");

  const offsetOf = (el) => {
    const top = el.getBoundingClientRect().top;
    if (!scroller) return top + window.scrollY;
    const within = top - scroller.getBoundingClientRect().top;
    /* scrolling natively, the wrapper sits in the flow: add where it starts */
    const start = root.classList.contains("is-native-scroll")
      ? scroller.getBoundingClientRect().top + window.scrollY
      : 0;
    return within + start;
  };

  const go = (id, smooth) => {
    const target = document.getElementById(id);
    if (!target) return false;
    const top = id === "top" ? 0 : Math.max(0, Math.round(offsetOf(target)));
    const native = !scroller || root.classList.contains("is-native-scroll");
    window.scrollTo({ top, behavior: smooth && native && !reduceMotion ? "smooth" : "auto" });
    return true;
  };

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = decodeURIComponent(link.getAttribute("href").slice(1));
    /* a bare "#" has nowhere to go; do not let it throw the page to the top */
    if (!id) { event.preventDefault(); return; }
    if (go(id, true)) {
      event.preventDefault();
      history.replaceState(null, "", "#" + id);
    }
  });

  /* arriving on a #hash: go there once the layout has settled */
  if (location.hash.length > 1) {
    const id = decodeURIComponent(location.hash.slice(1));
    window.addEventListener("load", () => {
      requestAnimationFrame(() => go(id, false));
    }, { once: true });
  }

  /* — which pill is current: the section crossing the middle of the screen;
       over the hero the page's own entry, Fleet, stays lit — */
  const pills = [...document.querySelectorAll('.l-nav__pill[href^="#"]')];
  if (!pills.length || !("IntersectionObserver" in window)) return;
  const home = pills[0].getAttribute("href").slice(1);
  const ids = [...new Set(pills.map((p) => p.getAttribute("href").slice(1)))];
  const watched = ["top", ...ids].map((id) => document.getElementById(id)).filter(Boolean);

  const setCurrent = (id) => {
    pills.forEach((pill) => {
      const on = pill.getAttribute("href") === "#" + id;
      pill.classList.toggle("is-current", on);
      if (on) pill.setAttribute("aria-current", "location");
      else pill.removeAttribute("aria-current");
    });
  };

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      setCurrent(entry.target.id === "top" ? home : entry.target.id);
    }
  }, { rootMargin: "-50% 0px -50% 0px" });
  watched.forEach((el) => io.observe(el));
}

/* ═══════════════════════ boot ═══════════════════════ */

function boot() {
  const playTitle = buildTitle();
  const playNav = buildNavbar();
  const { curtainLift } = buildLoader();

  /* the headline rises as the surface parts, and the background finishes
     settling just after the halves clear the frame */
  playTitle(reduceMotion ? 0 : curtainLift + 100);
  playNav(reduceMotion ? 0 : curtainLift + 400);
  settleBackground(reduceMotion ? 0 : curtainLift + 300);

  initScroll();
  initReveals();
  initWordHighlight();
  initMetrics();
  initGallery();
  initQuotes();
  initFaq();
  initCtaVideo();
  initCtaTitle();
  initAnchors();

  const container = document.getElementById("webgl");
  const background = document.querySelector("[data-mv-bg]");
  const hero = container && createFluidHero(container, {
    colorSrc: "assets/hero-mentorship.webp",
    monoSrc: "assets/hero-mentorship.webp",
    colorSrcMobile: "assets/hero-mentorship.webp",
    monoSrcMobile: "assets/hero-mentorship.webp",
  });

  if (!hero) {
    background && background.classList.add("is-fallback");
    return;
  }

  /* the module keeps itself sized to #webgl; orientation changes need a nudge
     because the resize event can fire before the new layout is committed */
  window.addEventListener("orientationchange", () => {
    requestAnimationFrame(() => hero.resize());
  }, { passive: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}