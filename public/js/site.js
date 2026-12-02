/* 站点壳。提示词只是其中一个板块。
 *
 * 新板块：复制 public/js/sections/template.js，在 index.html 的 Site.start() 之前引入。
 *
 * Site.register({
 *   id: "notes",          // 地址 #/notes。字母开头，只能含字母、数字、短横线、下划线
 *   mark: "记",           // 页头方块里的一个字
 *   eyebrow: "笔记",
 *   title: "标题",        // 页头大标题
 *   navLabel: "笔记",     // 顶栏和首页卡片上的短名，缺省用 title
 *   summary: "首页卡片上的一句话",
 *   order: 20,            // 越小越靠前
 *   ready: true,          // false 时不调用 mount，直接用共用的空态
 *   element: "view-id",   // 可选。页面里已经写好的节点，壳只负责显示和隐藏
 *   mount(ctx) {},        // ctx.root 内容区，ctx.tools 页头右侧
 *   unmount(ctx) {},      // 返回 false 可取消这次离开
 *   onRoute(ctx, rest) {},// 同一板块里 hash 后面的路径变了。#/notes/a → rest 是 ["a"]
 * })
 *
 * ctx.toast(文字)、ctx.setFoot(文字)、ctx.navigate(板块id)、ctx.signal
 * 离开板块时 signal 会中止。按钮、卡片、空态沿用 app.css 里的 .btn .chip .card .empty .note。
 * 导航是左侧 Dock。进入板块时先淡出上一页，再让新页面和卡片错开上浮。
 */
const Site = (() => {
  const sections = [];
  let active = null;
  let navToken = 0;
  let registerSeq = 0;

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char]));
  }

  function register(section) {
    if (!section || typeof section !== "object") throw new Error("板块登记要传入对象");
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(section.id || "")) {
      throw new Error("板块 id 要以字母开头，只能含字母、数字、短横线和下划线");
    }
    if (section.id === "home") throw new Error("home 留给首页");
    if (sections.some((item) => item.id === section.id)) throw new Error("板块 id 重复：" + section.id);
    sections.push({ ...section, _seq: registerSeq += 1 });
    sections.sort((a, b) => (a.order || 0) - (b.order || 0) || a._seq - b._seq);
  }

  function toast(message) {
    const node = document.getElementById("toast");
    if (!node) return;
    node.textContent = message;
    node.hidden = false;
    clearTimeout(node._timer);
    node._timer = setTimeout(() => {
      node.hidden = true;
    }, 4200);
  }

  function parseHash() {
    const raw = location.hash.replace(/^#/, "");
    const legacy = raw.match(/^item=(.*)$/);
    if (legacy) return { redirect: "#/prompts/" + legacy[1] };
    const path = raw.replace(/^\//, "");
    if (!path) return { name: "home", rest: [] };
    const parts = path.split("/").filter(Boolean).map((part) => {
      try { return decodeURIComponent(part); }
      catch (_error) { return part; }
    });
    return { name: parts[0], rest: parts.slice(1) };
  }

  const ICONS = {
    home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
    prompts: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="m8 15 2.2-2.2a1 1 0 0 1 1.4 0L14 15l1.2-1.2a1 1 0 0 1 1.4 0L20 17"/><circle cx="9" cy="9" r="1"/>',
    mine: '<circle cx="12" cy="9" r="3"/><path d="M6.5 19.2c1.1-2.5 3-3.7 5.5-3.7s4.4 1.2 5.5 3.7"/>',
    lora: '<path d="m12 3 8 4.5-8 4.5L4 7.5 12 3z"/><path d="m4 12 8 4.5 8-4.5"/><path d="m4 16.5 8 4.5 8-4.5"/>',
  };

  function icon(id) {
    const body = ICONS[id] || '<rect x="5" y="5" width="14" height="14" rx="3"/>';
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function renderNav(currentId) {
    const nav = document.getElementById("site-nav");
    const brand = document.querySelector(".dock-brand");
    if (brand) {
      brand.classList.toggle("is-on", currentId === "home");
      if (currentId === "home") brand.setAttribute("aria-current", "page");
      else brand.removeAttribute("aria-current");
    }
    const links = [{ id: "home", label: "首页", href: "#/" }].concat(sections.map((section) => ({
      id: section.id,
      label: section.navLabel || section.title || section.id,
      href: "#/" + encodeURIComponent(section.id),
    })));
    nav.innerHTML = links.map((link) => {
      const on = link.id === currentId;
      return `<a href="${link.href}" class="dock-item${on ? " is-on" : ""}" aria-label="${esc(link.label)}"${on ? ' aria-current="page"' : ""}><span class="dock-ico">${icon(link.id)}</span><span class="dock-tip" aria-hidden="true">${esc(link.label)}</span></a>`;
    }).join("");
  }

  function renderHome() {
    const grid = document.getElementById("home-grid");
    const chev = `<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
    const cards = sections.map((section) => `<a class="section-card" href="#/${encodeURIComponent(section.id)}">
      <span class="mark" aria-hidden="true">${esc(section.mark || "板")}</span>
      <div class="section-copy">
        <p class="eyebrow">${esc(section.eyebrow || "")}</p>
        <h2>${esc(section.navLabel || section.title || section.id)}</h2>
        <p class="section-summary">${esc(section.summary || "")}</p>
      </div>
      ${chev}
    </a>`).join("");
    grid.innerHTML = cards + `<article class="section-card is-reserved">
      <span class="mark mark-ghost" aria-hidden="true">+</span>
      <div class="section-copy">
        <p class="eyebrow">预留</p>
        <h2>下一个板块</h2>
        <p class="section-summary">在 <code>public/js/sections/</code> 里新增脚本，调用 <code>Site.register</code>。页头、按钮和进入动画沿用现在这套。</p>
      </div>
    </article>`;
  }

  function reveal(node) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const previous = [...document.querySelectorAll(".view")].filter((view) => !view.hidden && view !== node);
    previous.forEach((view) => {
      view.classList.remove("is-entering");
      view.classList.add("is-leaving");
    });
    node.hidden = false;
    node.classList.remove("is-leaving");
    void node.offsetWidth;
    node.classList.add("is-entering");
    const finish = () => {
      previous.forEach((view) => {
        if (view === node) return;
        view.hidden = true;
        view.classList.remove("is-leaving", "is-entering");
      });
    };
    if (reduce || !previous.length) finish();
    else window.setTimeout(finish, 200);
  }

  function makeContext() {
    const controller = new AbortController();
    const ctx = {
      root: document.getElementById("mount-stage"),
      tools: document.getElementById("mount-tools"),
      signal: controller.signal,
      toast,
      navigate(id) { location.hash = "/" + String(id || ""); },
      setFoot(text) {
        const foot = document.getElementById("mount-foot");
        const value = text ? String(text) : "";
        foot.textContent = value;
        foot.hidden = !value;
      },
    };
    return { ctx, abort: () => controller.abort() };
  }

  function resetMount() {
    document.getElementById("mount-tools").replaceChildren();
    document.getElementById("mount-stage").replaceChildren();
    const foot = document.getElementById("mount-foot");
    foot.textContent = "";
    foot.hidden = true;
  }

  function fillMount(section) {
    document.getElementById("mount-mark").textContent = section.mark || "板";
    document.getElementById("mount-eyebrow").textContent = section.eyebrow || "";
    document.getElementById("mount-title").textContent = section.title || section.id;
  }

  function paintPending(section) {
    document.getElementById("mount-stage").innerHTML = `<div class="section-placeholder"><div class="empty"><h2>${esc(section.title || section.id)}</h2><p>${esc(section.summary || "这个板块还没接上界面。")}</p></div></div>`;
  }

  function leaveCurrent() {
    if (!active) return true;
    const leaving = active;
    if (typeof leaving.section.unmount === "function" && leaving.section.unmount(leaving.ctx) === false) return false;
    leaving.abort();
    active = null;
    return true;
  }

  async function showRoute(route) {
    const seq = ++navToken;
    if (route.redirect) {
      location.replace(route.redirect);
      return;
    }
    if (route.name === "home") {
      if (!leaveCurrent()) return;
      if (seq !== navToken) return;
      renderNav("home");
      renderHome();
      reveal(document.getElementById("view-home"));
      document.title = "站点";
      return;
    }

    const section = sections.find((item) => item.id === route.name);
    if (!section) {
      if (!leaveCurrent()) return;
      if (seq !== navToken) return;
      renderNav("home");
      resetMount();
      fillMount({ mark: "无", eyebrow: "站点", title: "没有这个板块" });
      paintPending({ title: "没有这个板块", summary: "地址对不上已登记的板块。" });
      reveal(document.getElementById("view-mount"));
      document.title = "站点";
      return;
    }

    const same = active && active.section.id === section.id;
    if (!same) {
      if (!leaveCurrent()) return;
      if (seq !== navToken) return;
      const made = makeContext();
      active = { section, ctx: made.ctx, abort: made.abort };
      renderNav(section.id);
      document.title = (section.navLabel || section.title || section.id) + " · 站点";
      if (section.element) {
        const node = document.getElementById(section.element);
        if (!node) throw new Error("找不到板块节点 " + section.element);
        reveal(node);
      } else {
        resetMount();
        fillMount(section);
        reveal(document.getElementById("view-mount"));
        if (section.ready === false || typeof section.mount !== "function") paintPending(section);
        else await section.mount(made.ctx);
      }
      if (seq !== navToken) return;
      if (section.element && typeof section.mount === "function") await section.mount(made.ctx);
      if (seq !== navToken) return;
    }

    if (active && typeof active.section.onRoute === "function") {
      active.section.onRoute(active.ctx, route.rest || []);
    }
  }

  function bindToTop() {
    const button = document.getElementById("to-top");
    if (!button) return;
    const sync = () => {
      const on = window.scrollY > 360;
      button.classList.toggle("is-on", on);
      button.tabIndex = on ? 0 : -1;
      button.setAttribute("aria-hidden", on ? "false" : "true");
    };
    window.addEventListener("scroll", sync, { passive: true });
    button.addEventListener("click", () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    sync();
  }

  const THEME_KEY = "prompt-gallery-theme";

  function savedTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === "light" || saved === "dark" ? saved : "";
    } catch (_error) {
      return "";
    }
  }

  function resolveTheme(saved) {
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const button = document.getElementById("theme-toggle");
    if (button) button.setAttribute("aria-label", theme === "dark" ? "切换到浅色" : "切换到深色");
    placeLiquids();
  }

  function bindTheme() {
    const button = document.getElementById("theme-toggle");
    applyTheme(resolveTheme(savedTheme()));
    if (!button) return;
    button.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(THEME_KEY, next); } catch (_error) {}
      applyTheme(next);
    });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (!savedTheme()) applyTheme(resolveTheme(""));
    });
  }

  function placeLiquids() {
    document.querySelectorAll(".filters, .modes").forEach((group) => {
      const active = group.querySelector(".is-on");
      let indicator = group.querySelector(":scope > .liquid");
      if (!indicator) {
        indicator = document.createElement("span");
        indicator.className = "liquid";
        indicator.setAttribute("aria-hidden", "true");
        group.prepend(indicator);
      }
      if (!active || !active.offsetWidth) {
        indicator.style.opacity = "0";
        return;
      }
      indicator.style.opacity = "1";
      indicator.style.width = active.offsetWidth + "px";
      indicator.style.height = active.offsetHeight + "px";
      indicator.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
    });
  }

  function bindLiquid() {
    const sync = () => placeLiquids();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "open"],
    });
    window.addEventListener("resize", sync);
    window.addEventListener("load", sync);
    sync();
  }

  const PALETTE_KEY = "prompt-gallery-palette";

  function savedPalette() {
    try {
      return localStorage.getItem(PALETTE_KEY) === "paper" ? "paper" : "blue";
    } catch (_error) {
      return "blue";
    }
  }

  function applyPalette(palette) {
    const next = palette === "paper" ? "paper" : "blue";
    document.documentElement.dataset.palette = next;
    document.querySelectorAll("[data-palette-choice]").forEach((button) => {
      const on = button.getAttribute("data-palette-choice") === next;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    placeLiquids();
  }

  function bindPalette() {
    applyPalette(savedPalette());
    document.querySelectorAll("[data-palette-choice]").forEach((button) => {
      button.addEventListener("click", () => {
        const next = button.getAttribute("data-palette-choice") === "paper" ? "paper" : "blue";
        try { localStorage.setItem(PALETTE_KEY, next); } catch (_error) {}
        if (next === "paper" && document.documentElement.dataset.theme === "dark") {
          try { localStorage.setItem(THEME_KEY, "light"); } catch (_error) {}
          applyTheme("light");
        }
        applyPalette(next);
      });
    });
  }

  function start() {
    bindTheme();
    bindPalette();
    bindLiquid();
    bindToTop();
    window.addEventListener("hashchange", () => { showRoute(parseHash()); });
    showRoute(parseHash());
  }

  function current() {
    return active ? active.section.id : "home";
  }

  return { register, start, toast, current };
})();
