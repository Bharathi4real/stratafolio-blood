const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mouse = matchMedia("(pointer: fine)").matches;
const OUT = "cubic-bezier(.16,1,.3,1)";
const clamp = (n) => Math.min(1, Math.max(0, n));

const readers = [];
let queued = 0;
const queue = () => {
  queued ||= requestAnimationFrame(() => {
    queued = 0;
    for (const read of readers) read();
  });
};
addEventListener("scroll", queue, { passive: true });
new ResizeObserver(queue).observe(document.body);
const onFrame = (read) => {
  readers.push(read);
  read();
};

const onEnter = (els, line, enter) => {
  const io = new IntersectionObserver(
    (entries) => {
      const batch = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      for (const el of batch) io.unobserve(el);
      if (batch.length) enter(batch);
    },
    { rootMargin: `100000px 0px ${Math.round((line - 1) * 100)}% 0px` },
  );
  for (const el of els) io.observe(el);
};

const themeSwitch = $(".theme-switch");
const showTheme = () => {
  const dark = root.dataset.theme !== "light";
  themeSwitch.setAttribute("aria-checked", dark);
  $('meta[name="theme-color"]').content = dark ? "#0b0b0d" : "#f5f2eb";
};
showTheme();
themeSwitch.addEventListener("pointerenter", () => {
  const next = root.dataset.theme === "light" ? "dark" : "light";
  const shape = matchMedia("(max-aspect-ratio: 1/1)").matches ? "tall" : "wide";
  new Image().src = `hero-${shape}-${next}.jpg`;
});
themeSwitch.addEventListener("click", () => {
  const apply = () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    showTheme();
    try {
      localStorage.setItem("theme", root.dataset.theme);
    } catch {}
  };
  if (!document.startViewTransition || still) return apply();
  const box = themeSwitch.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.style.setProperty("--reveal-at", `${x}px ${y}px`);
  root.style.setProperty("--reveal-r", `${reach}px`);
  root.classList.add("theme-vt");
  document.startViewTransition(apply).finished.finally(() => root.classList.remove("theme-vt"));
});

const header = $("[data-header]");
let lastY = scrollY;
onFrame(() => {
  header.classList.toggle("is-scrolled", scrollY > 40);
  if (scrollY !== lastY)
    header.classList.toggle("is-hidden", scrollY > lastY && scrollY > 400 && !root.classList.contains("menu-open"));
  lastY = scrollY;
});

const dock = $("[data-dock]");
const ind = $(".dock-ind");
const tabs = $$("a", dock);
let tab = null;
const point = (el) => {
  ind.style.opacity = el ? 1 : 0;
  if (!el) return;
  ind.style.width = `${el.offsetWidth}px`;
  ind.style.transform = `translateX(${el.offsetLeft}px)`;
};
for (const a of tabs) a.addEventListener("pointerenter", () => point(a));
dock.addEventListener("pointerleave", () => point(tab));
const targets = tabs.map((a) => document.getElementById(a.dataset.target));
onFrame(() => {
  const line = innerHeight * 0.45;
  const i = targets.findIndex((s) => {
    const box = s.getBoundingClientRect();
    return box.top <= line && box.bottom >= line;
  });
  tab = tabs[i] ?? null;
  for (const a of tabs) a.classList.toggle("is-active", a === tab);
  if (!dock.matches(":hover")) point(tab);
});

const menu = $("#menu");
const menuBtn = $("[data-menu-btn]");
const setMenu = (open) => {
  root.classList.toggle("menu-open", open);
  menu.dataset.open = open;
  menu.inert = !open;
  menu.setAttribute("aria-hidden", !open);
  menuBtn.setAttribute("aria-expanded", open);
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Menu");
  $("#main").inert = open;
  $(".footer").inert = open;
  if (!open) return;
  if (!still) {
    const rise = (els, from, duration, delay, gap) =>
      els.forEach((el, i) => {
        el.animate(
          { opacity: [0, 1], transform: [`translateY(${from})`, "none"] },
          { duration, delay: delay + i * gap, easing: OUT, fill: "backwards" },
        );
      });
    rise($$(".menu-links a"), "110%", 1000, 150, 50);
    rise($$(".ms-block"), "20px", 900, 350, 70);
  }
  setTimeout(() => $("a", menu).focus({ preventScroll: true }), 120);
};
menuBtn.addEventListener("click", () => setMenu(menu.dataset.open !== "true"));
menu.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || menu.dataset.open !== "true") return;
  setMenu(false);
  menuBtn.focus();
});

if (!still) {
  const inner = $("[data-hero-inner]");
  const hero = $("[data-hero]");
  onFrame(() => {
    const p = clamp(-hero.getBoundingClientRect().top / hero.offsetHeight);
    inner.style.transform = p ? `translateY(${-18 * p}%)` : "";
    inner.style.opacity = p ? 1 - 0.8 * p : "";
  });

  onEnter($$("[data-reveal]"), 0.88, (els) =>
    els.forEach((el, i) => {
      el.dataset.reveal = "in";
      el.animate(
        { opacity: [0, 1], transform: ["translateY(28px)", "none"] },
        { duration: 900, delay: i * 80, easing: OUT, fill: "backwards" },
      );
    }),
  );

  const counters = $$("[data-count]");
  for (const el of counters) el.textContent = "0";
  onEnter(counters, 0.9, (els) => {
    const start = performance.now();
    requestAnimationFrame(function step(now) {
      const t = clamp((now - start) / 1800);
      for (const el of els) el.textContent = Math.round(el.dataset.count * (1 - (1 - t) ** 4));
      if (t < 1) requestAnimationFrame(step);
    });
  });

  const strata = $$("[data-stratum]").map((el, i) => {
    const a = el.animate(
      { clipPath: ["inset(0 100% 0 0)", "inset(0)"] },
      { duration: 1200, delay: i * 120, easing: OUT, fill: "backwards" },
    );
    a.pause();
    return a;
  });
  onEnter($$(".strata"), 0.75, () => {
    for (const a of strata) a.play();
  });

  document.fonts.ready.then(() => {
    for (const el of $$("[data-split]")) {
      if (el.getBoundingClientRect().top <= innerHeight * 0.85) continue;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const texts = [];
      while (walker.nextNode()) texts.push(walker.currentNode);
      const slides = [];
      const holders = texts.map((text) => {
        const holder = document.createElement("span");
        for (const part of text.data.split(/(\s+)/)) {
          if (!part.trim()) {
            holder.append(part);
            continue;
          }
          const mask = document.createElement("span");
          const word = document.createElement("span");
          mask.className = "split-mask";
          word.textContent = part;
          mask.append(word);
          holder.append(mask);
          const slide = word.animate(
            { transform: ["translateY(140%)", "none"] },
            { duration: 1200, delay: slides.length * 35, easing: OUT, fill: "backwards" },
          );
          slide.pause();
          slides.push(slide);
        }
        text.replaceWith(holder);
        return holder;
      });
      onEnter([el], 0.85, () => {
        for (const s of slides) s.play();
        Promise.all(slides.map((s) => s.finished)).then(() => {
          holders.forEach((h, i) => {
            h.replaceWith(texts[i]);
          });
        });
      });
    }
  });
}

const rail = $("[data-rail]");
const nodes = $$(".node", rail);
let centers = [];
const measure = () => {
  centers = nodes.map((n) => n.parentElement.offsetTop + n.offsetTop + n.offsetHeight / 2);
  rail.style.setProperty("--rail-top", `${centers[0]}px`);
  rail.style.setProperty("--rail-h", `${centers.at(-1) - centers[0]}px`);
};
new ResizeObserver(() => {
  measure();
  queue();
}).observe(rail);
measure();
onFrame(() => {
  const span = Math.max(1, centers.at(-1) - centers[0]);
  const y = innerHeight * 0.62 - rail.getBoundingClientRect().top;
  const p = still ? 1 : clamp((y - centers[0]) / span);
  rail.style.setProperty("--p", p.toFixed(4));
  rail.style.setProperty("--head", p > 0.002 && p < 0.998 ? 1 : 0);
  nodes.forEach((n, i) => {
    n.classList.toggle("is-lit", centers[0] + p * span >= centers[i] - 2);
  });
});

const list = $("[data-work-list]");
const preview = $(".work-preview");
if (mouse) {
  const move = (e) => {
    preview.style.translate = `${e.clientX + 28}px ${e.clientY - preview.offsetHeight / 2}px`;
  };
  const hide = () => preview.classList.remove("is-on");
  list.addEventListener("pointermove", move);
  for (const row of $$("[data-work-item]"))
    row.addEventListener("pointerenter", (e) => {
      const fresh = !preview.classList.contains("is-on");
      $(".work-preview-inner").replaceChildren($("template", row).content.cloneNode(true));
      if (fresh) preview.style.transition = "none";
      move(e);
      void preview.offsetWidth;
      preview.style.transition = "";
      preview.classList.add("is-on");
    });
  list.addEventListener("pointerleave", hide);
  addEventListener("scroll", () => list.matches(":hover") || hide(), { passive: true });
}

const row = $("[data-topics]");
const chip = $(".topic-ind");
const place = () => {
  const on = $("input:checked + span", row);
  const a = row.getBoundingClientRect();
  const b = on.getBoundingClientRect();
  chip.style.cssText = `opacity:1;width:${b.width}px;height:${b.height}px;transform:translate(${b.left - a.left}px,${b.top - a.top}px)`;
};
row.addEventListener("change", place);
new ResizeObserver(place).observe(row);
document.fonts.ready.then(place);

const copy = $("[data-copy]");
copy.addEventListener("click", async () => {
  const act = $(".cm-act", copy);
  try {
    await navigator.clipboard.writeText(copy.dataset.copy);
    copy.classList.add("is-copied");
    act.textContent = "Copied";
    setTimeout(() => {
      copy.classList.remove("is-copied");
      act.textContent = "Copy";
    }, 2000);
  } catch {
    location.href = `mailto:${copy.dataset.copy}`;
  }
});
const form = $("[data-mail]");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const data = new FormData(form);
  const name = data.get("name").trim();
  const subject = encodeURIComponent(`${data.get("topic")}: ${name}`);
  const body = encodeURIComponent(`${data.get("message").trim()}\n\n${name}`);
  location.href = `mailto:${form.dataset.mail}?subject=${subject}&body=${body}`;
});

const clocks = $$("[data-clock]");
const time = new Intl.DateTimeFormat("en", { timeZone: clocks[0].dataset.clock, hour: "2-digit", minute: "2-digit", hour12: true });
const tick = () => {
  for (const el of clocks) el.textContent = time.format(new Date()).toUpperCase();
};
tick();
setInterval(tick, 15000);
for (const el of $$("[data-since]")) {
  const [year, month] = el.dataset.since.split("-").map(Number);
  const now = new Date();
  const total = Math.max(1, (now.getFullYear() - year) * 12 + now.getMonth() + 2 - month);
  const y = Math.floor(total / 12);
  const m = total % 12;
  el.textContent =
    "short" in el.dataset
      ? `${y}y${m ? ` ${m}m` : ""}`
      : [y && `${y} yr${y > 1 ? "s" : ""}`, m && `${m} mo${m > 1 ? "s" : ""}`].filter(Boolean).join(" ");
}

const draw = async (el) => {
  const res = await fetch(`art/${el.dataset.art}.txt`, { priority: "low" }).catch(() => null);
  if (res?.ok) el.innerHTML = await res.text();
};
const near = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      near.unobserve(e.target);
      draw(e.target.firstElementChild);
    }
  },
  { rootMargin: "300px" },
);
for (const el of $$("[data-art]")) {
  const svg = el.parentElement;
  if (mouse || !svg.classList.contains("card-topo")) near.observe(svg);
  else svg.parentElement.addEventListener("pointerenter", () => draw(el), { once: true });
}
