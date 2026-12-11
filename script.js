// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

// Theme toggle (remembers the visitor's choice)
const root = document.documentElement;
try {
  const saved = localStorage.getItem("theme");
  if (saved) root.dataset.theme = saved;
} catch {}
document.querySelector(".theme-toggle").addEventListener("click", () => {
  const isDark = root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = isDark ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch {}
});

// Project filters (data science / ML / cloud / SWE)
const filterButtons = document.querySelectorAll(".filters button");
const projects = document.querySelectorAll(".project[data-tags]");
filterButtons.forEach((btn) => btn.addEventListener("click", () => {
  const f = btn.dataset.filter;
  filterButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  projects.forEach((p) => { p.hidden = f !== "all" && !p.dataset.tags.split(" ").includes(f); });
  // While filtered, the two columns dissolve so the cards that are left fill from the left
  document.querySelector(".projects").classList.toggle("is-filtered", f !== "all");
}));

// Hero photos: three cutouts on one stage. They change on their own every few seconds, pausing
// only while off screen or in a background tab, and not at all with reduced motion. The arrows, a tap, a swipe or the arrow keys change the photo and restart the
// countdown, so it keeps rotating afterwards
const shots = document.querySelector(".shots");
if (shots) {
  const imgs = [...shots.querySelectorAll(".shots__img")];
  const status = shots.querySelector(".shots__status");
  const frame = shots.querySelector(".shots__frame");
  let current = 0, leaveTimer, toneTimer;

  const show = (i) => {
    i = (i + imgs.length) % imgs.length;
    if (i === current) return;
    clearTimeout(leaveTimer);
    imgs.forEach((img) => img.classList.remove("is-leaving"));
    imgs[current].classList.replace("is-active", "is-leaving");
    imgs[i].classList.add("is-active");
    leaveTimer = setTimeout(() => imgs.forEach((img) => img.classList.remove("is-leaving")), 600);
    frame.classList.add("is-toning");
    clearTimeout(toneTimer);
    toneTimer = setTimeout(() => frame.classList.remove("is-toning"), 950);
    frame.dataset.tone = imgs[i].dataset.tone;
    imgs.forEach((img, n) => img.setAttribute("aria-hidden", String(n !== i)));
    current = i;
  };

  // Autoplay
  const AUTO_MS = 5500;
  const stopped = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let onScreen = true, timer;
  const schedule = () => {
    clearTimeout(timer);
    if (stopped || !onScreen || document.hidden) return;
    timer = setTimeout(() => { show(current + 1); schedule(); }, AUTO_MS);
  };
  const take = (i) => {
    show(i);
    schedule();
    status.textContent = `Photo ${current + 1} of ${imgs.length}: ${imgs[current].alt}`;
  };
  document.addEventListener("visibilitychange", schedule);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; schedule(); }).observe(shots);
  schedule();

  let swiped = false;
  shots.querySelector(".shots__next").addEventListener("click", () => {
    if (swiped) { swiped = false; return; }
    take(current + 1);
  });
  shots.querySelectorAll(".shots__arrow").forEach((b) => b.addEventListener("click", () => take(current + Number(b.dataset.step))));
  shots.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    take(current + step);
  });

  // Swipe left for the next photo, right for the previous; vertical scrolling is left alone
  let startX = 0, startY = 0;
  frame.addEventListener("touchstart", (e) => {
    startX = e.touches[0].clientX; startY = e.touches[0].clientY;
  }, { passive: true });
  frame.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    swiped = true;
    setTimeout(() => { swiped = false; }, 400);
    take(current + (dx < 0 ? 1 : -1));
  });
}

// The capstone card opens into a panel.
// The panel is revealed with a clip-path that starts at the card's exact box, so nothing stretches.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.22, 1, .36, 1)";
let openPanel = null;

function connectPanel(card, panel, frameEl = card) {
  const cardFrame = () => {
    const from = frameEl.getBoundingClientRect(), to = panel.getBoundingClientRect();
    const w = Math.min(from.width, to.width), h = Math.min(from.height, to.height);
    const x = (to.width - w) / 2, y = (to.height - h) / 2;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    return { clipPath: `inset(${y}px ${x}px round 16px)`, transform: `translate(${dx}px, ${dy}px)` };
  };
  const full = { clipPath: "inset(0px 0px round 18px)", transform: "translate(0px, 0px)" };
  const backdrop = (from, to, duration) => {
    try { panel.animate([{ opacity: from }, { opacity: to }], { duration, easing: "ease", pseudoElement: "::backdrop", fill: "forwards" }); } catch (e) {}
  };
  const parts = () => [...panel.children].filter((el) => !el.classList.contains("panel__close"));

  const open = () => {
    if (panel.open || openPanel) return;
    openPanel = panel;
    document.documentElement.classList.add("study-open");
    panel.showModal();
    panel.scrollTop = 0;
    if (calm) return;
    backdrop(0, 1, 380);
    panel.animate([{ ...cardFrame(), opacity: 0.6 }, { ...full, opacity: 1 }], { duration: 560, easing: EASE });
    parts().forEach((el, i) =>
      el.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
        { duration: 460, delay: 140 + Math.min(i, 8) * 45, easing: EASE, fill: "backwards" }));
  };

  const close = () => {
    if (!panel.open || panel.dataset.closing) return;
    const done = () => {
      panel.close(); delete panel.dataset.closing; openPanel = null;
      document.documentElement.classList.remove("study-open");
      panel.getAnimations({ subtree: true }).forEach((an) => an.cancel());
    };
    if (calm) return done();
    panel.dataset.closing = "1";
    // Content fades first, then the frame folds back into the card and fades onto it.
    parts().forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-out", fill: "forwards" }));
    backdrop(1, 0, 420);
    panel.animate([{ ...full, opacity: 1 }, { ...cardFrame(), opacity: 1, offset: 0.8 }, { ...cardFrame(), opacity: 0 }],
      { duration: 440, easing: EASE, fill: "forwards" }).onfinish = done;
  };

  card.addEventListener("click", (e) => { if (!e.target.closest("a")) open(); });
  panel.querySelector(".panel__close").addEventListener("click", close);
  panel.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  panel.addEventListener("click", (e) => {
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
}

const capstone = document.getElementById("capstone");
if (capstone) connectPanel(capstone, document.getElementById("capstone-study"));

// Project stories: the card lifts, a side sheet slides in, and a loss curve down its edge
// draws as you read, lighting each part of the story as it arrives
const SVG_NS = "http://www.w3.org/2000/svg";
// Stories opened in this tab are remembered until it closes (reloads keep it), so those cards stop hinting
const readStories = () => { try { return JSON.parse(sessionStorage.getItem("storiesRead")) || []; } catch { return []; } };
const markStoryRead = (id) => {
  const read = readStories();
  if (read.includes(id)) return;
  try { sessionStorage.setItem("storiesRead", JSON.stringify([...read, id])); } catch {}
};
// Mouse or touch is decided by the pointer the visitor is actually using, because some phones
// (many Android ones) report that they can hover. The media query is only the guess before any input.
const hoverQuery = matchMedia("(hover: hover)");
let lastPointer = null;
const hoverable = { get matches() { return lastPointer ? lastPointer === "mouse" : hoverQuery.matches; } };
const pointer = { x: -1, y: -1 };
const notePointer = (e) => {
  if (e.pointerType === lastPointer) return;
  lastPointer = e.pointerType;
  document.documentElement.classList.toggle("is-touch", lastPointer !== "mouse");
};
addEventListener("pointerdown", notePointer, { capture: true, passive: true });
addEventListener("pointermove", (e) => { notePointer(e); pointer.x = e.clientX; pointer.y = e.clientY; }, { capture: true, passive: true });
// Restart a card's cue highlight (sweep + underline). With reduced motion it shows a static underline for a moment instead
const playCue = (el) => {
  el.classList.remove("cue-play", "cue-static");
  void el.offsetWidth;
  if (calm) { el.classList.add("cue-static"); setTimeout(() => el.classList.remove("cue-static"), 2600); return; }
  el.classList.add("cue-play");
};
const storyUnread = (card) => { const s = card.querySelector("[data-story]"); return Boolean(s) && !readStories().includes(s.dataset.story); };
// On touch devices (no hover) one project is expanded at a time, and it stays so until a tap elsewhere
const setCardOpen = (card, on) => {
  card.classList.toggle("is-open", on);
  const t = card.querySelector(".project__open");
  if (t) t.setAttribute("aria-expanded", String(on));
};
const collapseOthers = (keep) => document.querySelectorAll(".project.is-open").forEach((c) => { if (c !== keep) setCardOpen(c, false); });
function connectStory(cue, sheet) {
  const html = document.documentElement;
  const card = cue.closest(".project");
  const scroller = sheet.querySelector(".story__scroll");
  const body = sheet.querySelector(".story__body");
  const svg = sheet.querySelector(".story__curve");
  const track = svg.querySelector(".story__track"), line = svg.querySelector(".story__line");
  const beats = [...sheet.querySelectorAll(".beat")];
  const fromBelow = matchMedia("(max-width: 600px)");
  let nodes = [], marks = [], len = 0, frame = 0;

  // One point per beat; x is the beat's "loss", so the line spikes where it got hard and settles as it resolves
  const layout = () => {
    const w = svg.clientWidth, top = body.getBoundingClientRect().top;
    const pts = beats.map((b) => [4 + (w - 8) * Number(b.dataset.loss), b.getBoundingClientRect().top - top + 9]);
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2;
      d += ` C${x0} ${my} ${x1} ${my} ${x1} ${y1}`;
    }
    track.setAttribute("d", d);
    line.setAttribute("d", d);
    len = line.getTotalLength();
    line.style.strokeDasharray = len;
    nodes.forEach((n) => n.remove());
    nodes = pts.map(([x, y]) => {
      const c = document.createElementNS(SVG_NS, "circle");
      c.setAttribute("class", "node"); c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 5);
      return svg.appendChild(c);
    });
    marks = pts.map(([, y]) => lengthAt(y));
  };
  // The path only ever moves down, so the length at a given height can be found by bisection
  const lengthAt = (y) => {
    let lo = 0, hi = len;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (line.getPointAtLength(mid).y < y) lo = mid; else hi = mid; }
    return hi;
  };
  // The reading line sits 60% down the sheet; reaching the bottom finishes the curve
  const draw = () => {
    frame = 0;
    const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
    const readY = scroller.clientHeight * 0.6 - (body.getBoundingClientRect().top - scroller.getBoundingClientRect().top);
    const l = atEnd ? len : Math.min(len, Math.max(0, lengthAt(readY)));
    line.style.strokeDashoffset = len - l;
    marks.forEach((m, i) => { if (l >= m - 1) { nodes[i].classList.add("is-hit"); beats[i].classList.add("is-in"); } });
  };
  const backdrop = (from, to, duration) => {
    try { sheet.animate([{ opacity: from }, { opacity: to }], { duration, easing: "ease", pseudoElement: "::backdrop", fill: "forwards" }); } catch (e) {}
  };
  const open = () => {
    if (sheet.open) return;
    markStoryRead(sheet.id);
    if (!hoverable.matches) collapseOthers(card);
    card.classList.add("is-lifted", "is-open");
    html.classList.add("story-open");
    sheet.showModal();
    scroller.scrollTop = 0;
    beats.forEach((b) => b.classList.remove("is-in"));
    layout();
    line.style.transition = "none";
    line.style.strokeDashoffset = len;
    line.getBoundingClientRect();
    line.style.transition = "stroke-dashoffset .9s cubic-bezier(.22, 1, .36, 1)";
    if (calm) { line.style.transition = "none"; return draw(); }
    backdrop(0, 1, 420);
    sheet.animate([{ transform: fromBelow.matches ? "translateY(100%)" : "translateX(100%)" }, { transform: "none" }],
      { duration: 620, easing: EASE });
    setTimeout(draw, 380);
  };
  const close = () => {
    if (!sheet.open || sheet.dataset.closing) return;
    const done = () => {
      sheet.close(); delete sheet.dataset.closing;
      sheet.getAnimations().forEach((an) => an.cancel());
      card.classList.remove("is-lifted");
      // The preview stays expanded only if the pointer is still on the card when the sheet closes
      const r = card.getBoundingClientRect();
      const onCard = pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
      // On touch devices the card stays expanded until the visitor taps elsewhere
      if (hoverable.matches && !onCard) card.classList.remove("is-open");
      html.classList.remove("story-open");
    };
    if (calm) return done();
    sheet.dataset.closing = "1";
    html.classList.remove("story-open");
    backdrop(1, 0, 380);
    sheet.animate([{ transform: "none" }, { transform: fromBelow.matches ? "translateY(100%)" : "translateX(100%)" }],
      { duration: 420, easing: "cubic-bezier(.5, 0, .75, 0)", fill: "forwards" }).onfinish = done;
  };

  cue.addEventListener("click", (e) => { e.stopPropagation(); open(); });
  card.addEventListener("mouseleave", () => { if (hoverable.matches && !sheet.open) card.classList.remove("is-open"); });
  sheet.querySelector(".story__close").addEventListener("click", close);
  sheet.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  sheet.addEventListener("click", (e) => {
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  scroller.addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(draw); }, { passive: true });
  addEventListener("resize", () => { if (sheet.open) { layout(); line.style.transition = "none"; draw(); } });
}
document.querySelectorAll("[data-story]").forEach((cue) => {
  const sheet = document.getElementById(cue.dataset.story);
  if (sheet) connectStory(cue, sheet);
});
// Project cards: tap or click (or Enter on the title) expands the card in place; hover does the same on mouse devices
// A click on a card that hover has opened closes it, and it stays shut until the pointer leaves
// Cards with a story open it from a click or tap anywhere on the card (the title's overlay covers it);
// hover still previews on mouse devices
const tapHinted = new Set();
document.querySelectorAll(".project").forEach((card) => {
  const btn = card.querySelector(".project__open");
  const story = card.querySelector("[data-story]");
  card.addEventListener("click", (e) => {
    if (e.target.closest("a, [data-story]")) return;
    if (story) {
      // Mouse: a click opens the story. Touch: the first tap expands the preview, the next one opens the story
      if (hoverable.matches || card.classList.contains("is-open")) return story.click();
      collapseOthers(card); setCardOpen(card, true);
      if (storyUnread(card) && !tapHinted.has(card)) { tapHinted.add(card); playCue(card); }
      return;
    }
    const shown = card.classList.contains("is-open") ||
      (hoverable.matches && card.matches(":hover") && !card.classList.contains("is-shut"));
    if (!shown && !hoverable.matches) collapseOthers(card);
    card.classList.toggle("is-open", !shown);
    card.classList.toggle("is-shut", shown);
    btn.setAttribute("aria-expanded", String(!shown));
  });
  card.addEventListener("mouseleave", () => card.classList.remove("is-shut"));
});
// Touch: a tap outside every project (and outside an open story) collapses the expanded card
document.addEventListener("click", (e) => {
  if (hoverable.matches || e.target.closest(".project, dialog")) return;
  collapseOthers(null);
});
// Mouse: the first time the pointer rests on a project whose story is unread, its cue plays the highlight once per page load
const hoverHinted = new Set();
document.querySelectorAll(".project").forEach((card) => {
  const cue = card.querySelector(".project__cue");
  if (!cue) return;
  let t = 0;
  card.addEventListener("mouseenter", () => {
    if (!hoverable.matches || hoverHinted.has(card)) return;
    t = setTimeout(() => {
      if (!storyUnread(card)) return;
      hoverHinted.add(card);
      if (!cue.getAnimations().some((a) => a.playState === "running")) playCue(card);
    }, 200);
  });
  card.addEventListener("mouseleave", () => clearTimeout(t));
});

// Xebia track: hovering a month plays its scene below, leaving the card closes it,
// and a click or tap always toggles. In one column the scene opens under its month.
const now = document.querySelector(".now");
if (now) {
  const monthBtns = [...now.querySelectorAll(".track__btn")];
  const canHover = hoverable;
  let current = null, timer;
  // While the agent run plays, nothing opens or closes (it would move what the run measured at its start);
  // the last thing pointed at or clicked is held and opens the moment the run ends
  let held;
  now.addEventListener("agentdone", () => { if (held !== undefined) { const id = held; held = undefined; show(id); } });
  const show = (id) => {
    if (now.classList.contains("agent-run")) { held = id; return; }
    current = id;
    now.classList.toggle("is-showing", Boolean(id));
    if (id) now.dataset.scene = id;
    monthBtns.forEach((b) => b.setAttribute("aria-expanded", String(b.getAttribute("aria-controls") === id)));
    now.querySelectorAll(".scene").forEach((s) => s.classList.toggle("is-on", s.id === id));
  };
  const after = (ms, fn) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  let shutByClick = null;
  monthBtns.forEach((b) => {
    const id = b.getAttribute("aria-controls");
    // Opens once the pointer rests on a month, so gliding past one on the way to the scene doesn't switch it
    const rest = () => { if (canHover.matches && current !== id && shutByClick !== id) after(140, () => show(id)); };
    b.addEventListener("mouseenter", rest);
    b.addEventListener("mousemove", rest);
    b.addEventListener("mouseleave", () => { shutByClick = null; if (current !== id) clearTimeout(timer); });
    b.addEventListener("click", () => {
      clearTimeout(timer);
      shutByClick = current === id ? id : null;
      show(current === id ? null : id);
    });
  });
  now.addEventListener("mouseenter", () => clearTimeout(timer));
  now.addEventListener("mouseleave", () => { if (canHover.matches) after(250, () => show(null)); });
}

// Xebia scenes: one element inside each picture can be tapped to play what I learnt that month.
// A month told in beats steps through them, one narration line each; the others play once.
// Tapping again, or anywhere on the picture while it plays, ends it early
const stillMotion = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll(".scene").forEach((fig) => {
  const tap = fig.querySelector(".tap");
  if (!tap) return;
  const beats = (tap.dataset.beats || "").split(",").map(Number).filter(Boolean);
  const lines = [...fig.querySelectorAll(".scene__say li")];
  let timers = [];
  const playing = () => fig.hasAttribute("data-play");
  const setBeat = (n) => {
    if (n) fig.dataset.beat = String(n); else delete fig.dataset.beat;
    lines.forEach((li, i) => li.classList.toggle("is-on", i + 1 === n));
  };
  const stop = () => {
    timers.forEach(clearTimeout);
    timers = [];
    fig.removeAttribute("data-play");
    fig.classList.remove("is-still");
    setBeat(0);
  };
  const play = () => {
    stop();
    void fig.getBoundingClientRect(); // so a replay starts from the beginning
    fig.setAttribute("data-play", "");
    fig.classList.add("is-played"); // the wiggle and twinkle cues have done their job until the next page load
    if (!beats.length) { timers.push(setTimeout(stop, Number(tap.dataset.ms) || 6500)); return; }
    // Reduced motion: the last beat, still, with every line of the story; the next tap clears it
    if (stillMotion.matches) { fig.classList.add("is-still"); setBeat(beats.length); lines.forEach((li) => li.classList.add("is-on")); return; }
    let at = 0;
    beats.forEach((ms, i) => { timers.push(setTimeout(() => setBeat(i + 1), at)); at += ms; });
    timers.push(setTimeout(stop, at));
  };
  tap.addEventListener("click", (e) => { e.stopPropagation(); playing() ? stop() : play(); });
  tap.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); playing() ? stop() : play(); }
  });
  fig.addEventListener("click", () => { if (playing()) stop(); });
  // The first time a month opens, its tappable part does one move to say hello
  new MutationObserver(() => {
    if (!fig.classList.contains("is-on")) { if (playing()) stop(); return; }
    if (fig.dataset.greeted === undefined && !stillMotion.matches) {
      fig.dataset.greeted = "";
      fig.classList.add("is-greet");
      setTimeout(() => fig.classList.remove("is-greet"), 2000);
    }
  }).observe(fig, { attributes: true, attributeFilter: ["class"] });
});

// Xebia timeline: which months are done, which is now, and where today's dot sits all follow
// today's date in India, so the card moves on its own. Edit the dates here.
const FDE_PROGRAMME = {
  start: '2026-10-01',   // TODO Anoop: confirm actual start date
  end:   '2026-12-31',   // TODO Anoop: confirm actual end / capstone defence date
  stages: [
    { id: 'oct', start: '2026-10-01', end: '2026-10-31' },
    { id: 'nov', start: '2026-11-01', end: '2026-11-30' },
    { id: 'dec', start: '2026-12-01', end: '2026-12-31' },
  ],
};
(() => {
  const track = document.querySelector(".now .track");
  if (!track) return;
  const DAY = 864e5;
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
  const utc = (s) => Date.parse(`${s}T00:00:00Z`);
  const days = (a, b) => Math.round((b - a) / DAY);
  // Today's calendar date in India, whatever the visitor's own timezone. ?today=YYYY-MM-DD tests another day
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
  const testDay = new URLSearchParams(location.search).get("today");
  const today = () => (isDate(testDay) ? testDay : fmt.format(new Date()));

  const stages = FDE_PROGRAMME.stages.map((s) => {
    const btn = track.querySelector(`[aria-controls="scene-${s.id}"]`);
    const li = btn && btn.closest("li"), label = btn && btn.querySelector("span");
    return li && label ? { ...s, li, label, month: label.textContent.split(" · ")[0] } : null;
  }).filter(Boolean);
  const kicker = document.querySelector(".now .kicker");
  const kickerText = kicker && [...kicker.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());

  const update = () => {
    const t = utc(today()), start = utc(FDE_PROGRAMME.start), end = utc(FDE_PROGRAMME.end);
    const total = days(start, end) + 1, dayNo = days(start, t) + 1, finished = t > end;
    stages.forEach((s) => {
      const a = utc(s.start), b = utc(s.end);
      const state = finished || t > b ? "done" : t >= a ? "now" : "next";
      const fill = state === "done" ? 1 : state === "now" ? (days(a, t) + 1) / (days(a, b) + 1) : 0;
      s.li.classList.toggle("is-done", state === "done");
      s.li.classList.toggle("is-now", state === "now");
      s.li.style.setProperty("--fill", fill.toFixed(4));
      s.label.textContent = state === "done" ? `${s.month} · done`
        : state === "now" ? `${s.month} · now · day ${dayNo} of ${total}` : s.month;
      // The month's own picture can show how far into it we are (December's chat does)
      const scene = document.getElementById(`scene-${s.id}`), dayText = scene && scene.querySelector(".d-day");
      if (scene) scene.style.setProperty("--day", fill.toFixed(4));
      if (dayText) {
        const len = days(a, b) + 1;
        dayText.textContent = state === "done" ? `${s.month} · done` : state === "now" ? `day ${days(a, t) + 1} of ${len}` : "starts soon";
      }
    });
    if (kickerText) kickerText.textContent = finished ? " Completed · Xebia" : " Currently · Xebia";
    // Over: the dot turns into a check and screen readers hear "Completed" too
    const section = track.closest(".now");
    section.classList.toggle("is-finished", finished);
    section.setAttribute("aria-label", finished ? "Completed" : "Currently");
  };
  update();
  // Transitions start after the first paint, so the dot doesn't slide in on load
  requestAnimationFrame(() => requestAnimationFrame(() => track.classList.add("is-live")));
  // A tab left open overnight rolls over at Indian midnight once it's looked at again
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") update(); });
})();

// Cue hints play once per page load, the first time a card is mostly on screen;
// a project whose story the visitor has already opened doesn't hint again
const cueWatch = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { playCue(e.target); cueWatch.unobserve(e.target); }
}, { threshold: 0.6 });
const alreadyRead = readStories();
document.querySelectorAll(".project, .now, .research").forEach((el) => {
  const story = el.querySelector("[data-story]");
  if (!story || !alreadyRead.includes(story.dataset.story)) cueWatch.observe(el);
});

// Fade sections in as they scroll into view
// Scroll choreography: each block resolves into place once, the first time it comes on screen.
// data-r picks the move: tilt for the big cards, photo for pictures, row for list rows, rise for the rest.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const groups = [
    [".now, .research, .project", "tilt"],
    [".section__head, .contact", "rise"],
    [".about__grid > *, .filters, .coursework, .subhead, .stats > div, .skills > div, .certs > li", "rise"],
    [".gallery figure", "photo"],
    [".timeline > li", "row"],
  ];
  // Section titles: the words rise one after another; the full title stays the accessible name
  document.querySelectorAll(".section__head h2, .contact h2").forEach((h) => {
    const text = h.textContent.trim();
    h.setAttribute("aria-label", text);
    h.classList.add("r-words");
    h.textContent = "";
    text.split(/\s+/).forEach((word, i) => {
      const w = document.createElement("span"), inner = document.createElement("span");
      w.className = "w"; w.setAttribute("aria-hidden", "true"); w.style.setProperty("--wi", i);
      inner.textContent = word; w.appendChild(inner); h.append(w, " ");
    });
  });
  document.querySelectorAll(".section__head .kicker, .contact > .kicker").forEach((k) => k.classList.add("r-type"));

  // The highlight numbers count up to their exact value, keeping their decimals, sign and unit
  // Screen readers get the real number once; only the visible digits count up
  document.querySelectorAll(".stats b").forEach((b) => {
    const real = b.textContent, shown = document.createElement("span"), heard = document.createElement("span");
    shown.setAttribute("aria-hidden", "true"); shown.textContent = real;
    heard.className = "r-sr"; heard.textContent = real;
    b.replaceChildren(shown, heard);
  });
  const countUp = (b) => {
    b = b.querySelector("[aria-hidden]") || b;
    const m = b.textContent.match(/^([+-]?)(\d+(?:\.\d+)?)(.*)$/);
    if (!m || still) return;
    const [, sign, num, unit] = m, end = parseFloat(num), dp = (num.split(".")[1] || "").length, t0 = performance.now(), dur = 1100;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      b.textContent = sign + (end * e).toFixed(dp) + unit;
      if (k < 1) requestAnimationFrame(tick); else b.textContent = sign + num + unit;
    };
    requestAnimationFrame(tick);
  };

  const io = new IntersectionObserver((entries) => {
    // Whatever comes on screen together plays as one gesture, in page order, a beat apart
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      const el = e.target;
      el.style.setProperty("--rd", `${Math.min(i, 6) * 80}ms`);
      el.classList.add("in");
      io.unobserve(el);
      const num = el.matches(".stats > div") && el.querySelector("b");
      if (num) setTimeout(() => countUp(num), Math.min(i, 6) * 80);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  groups.forEach(([sel, kind]) => document.querySelectorAll(sel).forEach((el) => {
    el.classList.add("reveal"); el.dataset.r = kind; io.observe(el);
  }));
})();

// Xebia card, agent run: the first time the card is properly on screen, one sparkle orb glides through
// October, November and December in a single smooth pass, filling each progress line as it goes; each month
// takes its colour as the orb reaches it (the day counting up), a glow sweeps the card once, and the badge goes "Thinking…" → "Up to date".
// About 1.6s, once per visit; nothing with reduced motion
(() => {
  const card = document.querySelector(".now"), badge = card && card.querySelector(".now__badge");
  if (!card || !badge || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const months = [...card.querySelectorAll(".track > li:not(.now__stage)")];
  // the "What I built" highlight waits for the run, then plays on all three months together
  cueWatch.unobserve(card);
  const log = document.createElement("span"); log.className = "now__log"; log.setAttribute("aria-hidden", "true"); badge.appendChild(log);
  const orb = document.createElement("span"); orb.className = "now__orb"; orb.setAttribute("aria-hidden", "true");
  card.append(orb);
  // from the first version: a soft scan line reads down the card, and a glowing comet races once round its edge
  const scan = document.createElement("div"); scan.className = "now__scan"; scan.setAttribute("aria-hidden", "true");
  const NS = "http://www.w3.org/2000/svg", trace = document.createElementNS(NS, "svg");
  trace.setAttribute("class", "now__trace"); trace.setAttribute("aria-hidden", "true");
  trace.innerHTML = '<defs><linearGradient id="agent-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6d73"/><stop offset=".55" stop-color="#e05bef"/><stop offset="1" stop-color="#6a00ff"/></linearGradient></defs><rect class="t-path" pathLength="100"/><rect class="t-comet" pathLength="100"/>';
  card.append(scan, trace);
  const sizeTrace = () => {
    const w = card.offsetWidth, h = card.offsetHeight;
    trace.setAttribute("viewBox", `0 0 ${w} ${h}`);
    trace.querySelectorAll("rect").forEach((r) => { r.setAttribute("x", 1); r.setAttribute("y", 1); r.setAttribute("width", w - 2); r.setAttribute("height", h - 2); r.setAttribute("rx", 15); });
  };
  const say = (t) => { log.textContent = "✦ " + t; };
  const label = (li) => li.querySelector(".track__btn span").textContent;
  const run = () => {
    sizeTrace();
    card.classList.add("agent-run");
    say("Thinking…");
    const box = card.getBoundingClientRect();
    // each month's stretch of line, in reading order
    const segs = months.map((li) => {
      const r = li.getBoundingClientRect(), fill = li.classList.contains("is-now") ? Math.max(0.06, parseFloat(li.style.getPropertyValue("--fill")) || 0) : 1;
      return { li, x0: r.left - box.left, x1: r.left - box.left + r.width * fill, y: r.top - box.top - 1 };
    });
    // one continuous path: along a line, across the gap to the next one (a quick hop when it is on a new row)
    const HOP = 70; let dist = 0; const legs = [];
    segs.forEach((s, i) => {
      if (i) { const p = segs[i - 1], same = Math.abs(p.y - s.y) < 4; legs.push({ hop: !same, from: dist, len: same ? s.x0 - p.x1 : HOP }); dist += legs[legs.length - 1].len; }
      s.start = dist; dist += s.x1 - s.x0; s.end = dist;
    });
    const START = 200, TRAVEL = 1150, at = (d) => d / dist;
    const kf = [{ transform: `translate(${segs[0].x0}px, ${segs[0].y}px) scale(.3)`, opacity: 0, offset: 0 }];
    segs.forEach((s, i) => {
      const hopBefore = i && legs[i - 1].hop;
      // the orb's position at any keyframe follows the same steady pace as the line it fills
      const xAt = (k) => s.x0 + (k * dist - s.start);
      if (i === 0) { const k = Math.min(.04, at(s.end) / 2); kf.push({ transform: `translate(${xAt(k)}px, ${s.y}px) scale(1)`, opacity: 1, offset: k }); }
      else if (hopBefore) { const k = Math.min(at(s.end), at(s.start) + .03); kf.push({ transform: `translate(${s.x0}px, ${s.y}px) scale(.5)`, opacity: 0, offset: at(s.start) }); kf.push({ transform: `translate(${xAt(k)}px, ${s.y}px) scale(1)`, opacity: 1, offset: k }); }
      kf.push({ transform: `translate(${s.x1}px, ${s.y}px) scale(1)`, opacity: 1, offset: at(s.end) });
      if (i < segs.length - 1 && legs[i].hop) kf.push({ transform: `translate(${s.x1}px, ${s.y}px) scale(.5)`, opacity: 0, offset: Math.min(at(s.end) + .02, at(segs[i + 1].start)) });
      // the line fills behind the orb, and the month takes its colour as it arrives
      const t0 = START + TRAVEL * at(s.start), d = TRAVEL * (at(s.end) - at(s.start));
      try { s.li.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: d, delay: t0, easing: "linear", fill: "both", pseudoElement: "::after" }); } catch (e) {}
      setTimeout(() => s.li.classList.add("is-fetched"), t0 + 40);
    });
    orb.animate(kf, { duration: TRAVEL, delay: START, easing: "linear", fill: "forwards" }); // steady pace, so each line fills exactly under it
    const day = (months.map(label).join(" ").match(/day (\d+) of (\d+)/) || []);
    const end = START + TRAVEL;
    // the current month's day counts up from its first day as the orb enters it, landing just after the orb stops
    const nowSeg = segs.find((s) => s.li.classList.contains("is-now")), nowLabel = nowSeg && nowSeg.li.querySelector(".track__btn span");
    const stage = nowSeg && FDE_PROGRAMME.stages.find((st) => nowSeg.li.querySelector(`[aria-controls="scene-${st.id}"]`));
    if (nowLabel && stage && day[1]) {
      const final = nowLabel.textContent, to = +day[1];
      const from = Math.min(to, Math.round((Date.parse(stage.start) - Date.parse(FDE_PROGRAMME.start)) / 864e5) + 1);
      const t0 = START + TRAVEL * at(nowSeg.start), dur = end + 300 - t0;
      nowLabel.textContent = final.replace(/day \d+/, `day ${from}`); // waits, grey, on the month's first day
      setTimeout(() => {
        const begin = performance.now();
        const tick = (now) => {
          const k = Math.min(1, (now - begin) / dur), n = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
          nowLabel.textContent = final.replace(/day \d+/, `day ${n}`);
          if (k < 1) requestAnimationFrame(tick); else nowLabel.textContent = final;
        };
        requestAnimationFrame(tick);
      }, t0);
    }
    setTimeout(() => { say(day[1] ? `Up to date · day ${day[1]}/${day[2]}` : "All three months reviewed"); orb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }); }, end);
    setTimeout(() => {
      card.classList.remove("agent-run"); card.classList.add("agent-done");
      card.dispatchEvent(new Event("agentdone"));
      months.forEach((li) => { li.classList.remove("is-fetched"); li.getAnimations({ subtree: true }).forEach((an) => { if (an.effect && an.effect.pseudoElement) an.cancel(); }); });
      orb.getAnimations().forEach((an) => an.cancel());
      log.textContent = "";
      playCue(card);
    }, end + 450);
    setTimeout(() => card.classList.remove("agent-done"), end + 1400);
  };
  // Plays once per visit, the first time more than half of the card is on screen
  const io = new IntersectionObserver(([e]) => {
    if (e.intersectionRatio >= 0.55) { io.disconnect(); run(); }
  }, { threshold: [0.55] });
  io.observe(card);
})();

// Capstone card figure: each point gets the offset back to one shared blob in the middle, so the
// scroll can play the clusters separating (see "Capstone card" in styles.css)
document.querySelectorAll(".research__visual .research__viz").forEach((svg) => {
  const cx = 128, cy = 96;
  svg.querySelectorAll(".viz-over rect, .viz-uav circle").forEach((el, i) => {
    const b = el.getBBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    const jx = Math.sin(i * 12.9898) * 9, jy = Math.cos(i * 78.233) * 7;
    el.style.setProperty("--dx", `${(cx - x + jx).toFixed(1)}px`);
    el.style.setProperty("--dy", `${(cy - y + jy).toFixed(1)}px`);
  });
});

// Contact form: sends through Web3Forms when the form has an access key; otherwise it opens
// the visitor's mail app with everything filled in, so it always reaches me
(() => {
  const form = document.querySelector(".cform");
  if (!form) return;
  const status = form.querySelector(".cform__status"), send = form.querySelector(".cform__send");
  const say = (text, kind = "") => { status.textContent = text; status.className = "cform__status" + (kind ? " is-" + kind : ""); };
  form.addEventListener("input", (e) => e.target.classList.remove("is-bad"));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fields = [...form.querySelectorAll("input[required], textarea[required]")];
    const bad = fields.filter((f) => !f.value.trim() || !f.checkValidity());
    fields.forEach((f) => f.classList.toggle("is-bad", bad.includes(f)));
    if (bad.length) { say(bad[0].name === "email" && bad[0].value ? "That email doesn't look right." : "Please fill in all three fields."); bad[0].focus(); return; }
    const val = (n) => form.querySelector(`[name="${n}"]`);
    if (val("botcheck").checked) return;
    const name = val("name").value.trim(), email = val("email").value.trim(), message = val("message").value.trim();
    const key = form.dataset.key;
    if (!key) {
      const subject = encodeURIComponent(`Hello from ${name}`), body = encodeURIComponent(`${message}\n\n${name} · ${email}`);
      location.href = `mailto:${form.dataset.to}?subject=${subject}&body=${body}`;
      say("Opening your mail app with the message ready to send.", "ok");
      return;
    }
    send.disabled = true; say("Sending…");
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: key, subject: `Portfolio message from ${name}`, from_name: name, name, email, replyto: email, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "failed");
      form.reset(); say("Thanks, your message is on its way.", "ok");
    } catch {
      say(`It didn't send. Please email ${form.dataset.to} instead.`, "err");
    } finally { send.disabled = false; }
  });
})();

// Menu: the button opens the card of sections; picking one, clicking elsewhere or Esc closes it
(() => {
  const menu = document.querySelector(".menu"), btn = menu && menu.querySelector(".menu__toggle");
  if (!btn) return;
  const items = [...menu.querySelectorAll(".nav__links a")];
  items.forEach((a, i) => a.style.setProperty("--i", i));
  const set = (open, focus) => {
    menu.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Menu");
    if (open && focus) items[0].focus({ preventScroll: true });
  };
  btn.addEventListener("click", (e) => set(!menu.classList.contains("is-open"), e.detail === 0));
  items.forEach((a) => a.addEventListener("click", () => set(false)));
  document.addEventListener("click", (e) => { if (!menu.contains(e.target)) set(false); });
  document.addEventListener("keydown", (e) => {
    if (!menu.classList.contains("is-open")) return;
    if (e.key === "Escape") { set(false); btn.focus(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const i = items.indexOf(document.activeElement), n = items.length;
      const next = i < 0 ? (e.key === "ArrowDown" ? 0 : n - 1) : (i + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
      items[next].focus();
    }
  });
})();

// Highlight the nav link for the section on screen
const links = [...document.querySelectorAll(".nav__links a")];
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
  }
}, { rootMargin: "-45% 0px -50% 0px" });
document.querySelectorAll("section[id]").forEach((s) => spy.observe(s));

// Clear the highlight while the hero is on screen
new IntersectionObserver(([e]) => {
  if (e.isIntersecting) links.forEach((a) => a.classList.remove("active"));
}, { rootMargin: "-45% 0px -50% 0px" }).observe(document.querySelector(".hero"));

// Page progress: reading the page is a training run. A loss curve runs down the right edge,
// the dot descends it as you scroll, and each section in the nav is an epoch you can jump to
const rail = document.querySelector(".rail"), topbar = document.querySelector(".topbar");
if (rail && topbar) {
  const svgNS = "http://www.w3.org/2000/svg";
  const line = rail.querySelector(".rail__line"), track = rail.querySelector(".rail__track");
  const dot = rail.querySelector(".rail__dot"), read = rail.querySelector(".rail__read");
  const epochs = links.map((a) => ({ el: document.querySelector(a.getAttribute("href")), name: a.textContent.trim().toLowerCase(), href: a.getAttribute("href") }))
    .filter((e) => e.el);
  const n = epochs.length;
  const ticks = epochs.map((e, i) => {
    const t = document.createElement("a");
    t.className = "rail__tick"; t.href = e.href;
    t.innerHTML = `<span>epoch ${i + 1}/${n} · ${e.name}</span>`;
    t.setAttribute("aria-label", `Go to ${e.name}`);
    return rail.appendChild(t);
  });
  const bars = epochs.map(() => topbar.appendChild(document.createElement("b")));
  let W = 0, H = 0, len = 0, frame = 0, idle = 0;
  // Loss falls fast at first, then flattens: x drifts from the outer edge toward the page as the run goes on
  const xAt = (t) => 6 + (W - 12) * Math.exp(-3.2 * t);
  const layout = () => {
    W = rail.clientWidth; H = rail.clientHeight;
    let d = "";
    for (let k = 0; k <= 40; k++) { const t = k / 40; d += `${k ? "L" : "M"}${xAt(t).toFixed(1)} ${(t * H).toFixed(1)} `; }
    track.setAttribute("d", d); line.setAttribute("d", d);
    len = line.getTotalLength(); line.style.strokeDasharray = len;
    draw();
  };
  const draw = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    const fracs = epochs.map((e) => Math.min(1, Math.max(0, (e.el.getBoundingClientRect().top + scrollY - innerHeight * 0.35) / max)));
    // A section counts as reached once its top passes a third of the way down the screen
    let cur = -1;
    fracs.forEach((f, i) => { if (p >= f - 0.002) cur = i; });
    if (W) {
      line.style.strokeDashoffset = len * (1 - p);
      dot.style.transform = `translate(${xAt(p)}px, ${p * H}px)`;
      read.style.left = `${xAt(p)}px`; read.style.top = `${p * H}px`;
      read.textContent = cur < 0 ? `epoch 0/${n} · init` : `epoch ${cur + 1}/${n} · ${epochs[cur].name}`;
      ticks.forEach((t, i) => { t.style.left = `${xAt(fracs[i])}px`; t.style.top = `${fracs[i] * H}px`; t.classList.toggle("is-hit", i <= cur); });
    }
    topbar.style.setProperty("--p", p);
    bars.forEach((b, i) => { b.style.left = `${fracs[i] * 100}%`; b.classList.toggle("is-hit", i <= cur); });
  };
  addEventListener("scroll", () => {
    if (!frame) frame = requestAnimationFrame(draw);
    rail.classList.add("is-moving");
    clearTimeout(idle); idle = setTimeout(() => rail.classList.remove("is-moving"), 1200);
  }, { passive: true });
  addEventListener("resize", layout);
  addEventListener("load", layout);
  layout();
}

// Toolkit on a phone does what hover does on a laptop, from a tap: the row lights up, and a tapped chip
// lifts in its brand colour. Another chip in the lit row takes the lift; the lit chip, the row's own
// space, or a tap anywhere else clears it. One row at a time
(() => {
  const rows = [...document.querySelectorAll(".skills > div")];
  if (!rows.length) return;
  const clear = () => document.querySelectorAll(".skills .is-on").forEach((el) => el.classList.remove("is-on"));
  rows.forEach((row) => row.addEventListener("click", (e) => {
    if (hoverable.matches) return;
    const chip = e.target.closest(".chip"), lit = row.classList.contains("is-on");
    const same = chip ? chip.classList.contains("is-on") : lit;
    clear();
    if (same) return;
    row.classList.add("is-on");
    if (chip) chip.classList.add("is-on");
  }));
  document.addEventListener("click", (e) => { if (!e.target.closest(".skills > div")) clear(); });
})();
