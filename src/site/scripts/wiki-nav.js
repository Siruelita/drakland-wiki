(() => {
  const bar = document.querySelector(".wiki-nav");
  if (!bar) return;
  const button = bar.querySelector(".wiki-menu-button");
  const sections = bar.querySelector(".wiki-sections");
  const shade = bar.querySelector(".wiki-shade");
  const close = bar.querySelector(".wiki-close");
  const mobile = matchMedia("(max-width: 820px)");
  const search = bar.querySelector(".search-button");

  function collapse(except) {
    for (const group of sections.querySelectorAll("details[open]")) {
      if (group !== except) group.open = false;
    }
  }
  function drawer(open, returnFocus = false) {
    collapse();
    bar.classList.toggle("is-open", open);
    document.body.classList.toggle("wiki-locked", open);
    button.setAttribute("aria-expanded", String(open));
    shade.hidden = !open;
    if (open) close.focus();
    else if (returnFocus) button.focus();
  }

  button.addEventListener("click", () => drawer(true));
  close.addEventListener("click", () => drawer(false, true));
  shade.addEventListener("click", () => drawer(false, true));
  mobile.addEventListener("change", () => drawer(false));
  window.addEventListener("pageshow", () => drawer(false));

  for (const group of bar.querySelectorAll("details")) {
    group.addEventListener("toggle", () => { if (group.open) collapse(group); });
  }
  document.addEventListener("click", event => {
    if (!sections.contains(event.target) && !button.contains(event.target)) collapse();
    if (sections.contains(event.target) && event.target.closest("a")) drawer(false);
  });
  bar.addEventListener("focusout", event => {
    if (!mobile.matches && !bar.contains(event.relatedTarget)) collapse();
  });
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") drawer(false);
    if (event.key === "Escape") {
      if (bar.classList.contains("is-open")) drawer(false, true);
      else {
        const focused = bar.querySelector("details[open] summary");
        collapse();
        focused?.focus();
      }
    }
    if (event.key === "Tab" && bar.classList.contains("is-open")) {
      const controls = [...sections.querySelectorAll("button, summary, a")].filter(el => el.getClientRects().length);
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === close) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        close.focus();
      }
    }
  });
  if (search) {
    search.setAttribute("role", "button");
    search.setAttribute("tabindex", "0");
    search.setAttribute("aria-label", "Buscar en la wiki");
    const label = search.querySelector(".search-text");
    if (label) label.textContent = "Buscar";
    search.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        search.click();
      }
    });
  }

  // La clase viaja en el enlace, incluso al abrir una pestaña nueva.
  const trail = document.querySelector(".wiki-path");
  const rowId = url => "conjuro-" + url.split("/").filter(Boolean).pop();
  if (trail?.dataset.spellClass) {
    for (const link of document.querySelectorAll("main table tbody tr td:first-child a.internal-link")) {
      link.closest("tr").id = rowId(link.pathname);
      const url = new URL(link.href);
      url.searchParams.set("clase", trail.dataset.spellClass);
      link.href = url.href;
    }
    if (location.hash.startsWith("#conjuro-")) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "center" });
    }
  }

  // Solo se admiten rutas publicadas de clases que conocen este conjuro.
  const from = new URLSearchParams(location.search).get("clase");
  if (!from || !trail?.dataset.via) return;
  const selected = JSON.parse(trail.dataset.via).find(([name]) => name === from);
  const level = trail.querySelector("li:nth-last-child(2) a");
  if (!selected || !level || !/^(Trucos|Nivel \d+)$/.test(level.textContent)) return;
  const [name, url] = selected;
  const back = [...document.querySelectorAll("main a.internal-link")].find(a => a.pathname === level.pathname);
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.textContent = name;
  link.href = url;
  item.append(link);
  level.parentElement.before(item);
  level.href = url + "#" + level.textContent.toLowerCase().replace(" ", "-");
  const returnLink = back || document.createElement("a");
  returnLink.textContent = "← Volver a " + name + " · " + level.textContent;
  returnLink.href = url + "#" + rowId(location.pathname);
  if (!back) {
    returnLink.className = "internal-link";
    document.querySelector("main").append(returnLink);
  }
})();
