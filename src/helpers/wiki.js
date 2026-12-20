const path = require("node:path");
const { parse } = require("node-html-parser");

// El árbol se regenera con los destinos reales de Digital Garden.
function buildWiki(notes) {
  const pages = notes.filter(({ data }) =>
    data["dg-publish"] === true && data["dg-note-properties"]?.visible_jugadores === true &&
    !data.hide && !data.eleventyExcludeFromCollections
  ).map(item => {
    const name = path.basename(item.inputPath, ".md");
    const meta = item.data["dg-note-properties"];
    const label = meta.aliases?.[0] || name.replace(/^Jugador - /, "");
    return { name, meta, label: label[0].toUpperCase() + label.slice(1), url: item.url };
  }).filter(p => p.url).sort((a, b) => a.label.localeCompare(b.label, "es"));

  const get = (name, label) => {
    const page = pages.find(p => p.name === name);
    return page && { url: page.url, label: label || page.label };
  };
  const kind = type => pages.filter(p => p.meta.tipo === type);
  const list = (...items) => items.filter(Boolean);
  const home = { url: "/", label: "Inicio" };
  const drak = get("Drakland - Portal", "Drakland");
  const tinker = get("Tinker");
  const cities = get("Ciudades - Tinker", "Ciudades");
  const geo = get("Geografía - Drakland", "Geografía de Drakland");
  const players = get("Jugadores");
  const characters = { url: "/personajes/", label: "Personajes" };
  const section = (id, label) => ({url: characters.url + "#" + id, label});
  const npcs = get("NPCs - Drakland", "NPCs de Drakland");
  const pantheon = get("Panteón de Isla Drak");
  const spells = get("Hechizos");
  const rules = get("Reglas rápidas");
  const forts = get("Bastiones");
  const sources = get("Fuentes y atribuciones");
  const events = kind("evento");
  const story = events.length === 1 ? events[0] :
    events.length && drak ? {url: drak.url + "#historia", label: "Historia"} : null;

  const pcs = kind("personaje").filter(p => p.meta.categoria === "PC");
  const living = pcs.filter(p => /^vivo$/i.test(p.meta.estado));
  const groups = [
    ["activos", "Personajes activos", living.filter(p => p.meta.pc_activo === true)],
    ["retirados", "Retirados", living.filter(p => p.meta.pc_activo === false)],
    ["fallecidos", "Fallecidos", pcs.filter(p => /^(muerto|fallecido)$/i.test(p.meta.estado))],
    ["npcs", "Personajes no jugadores", kind("personaje").filter(p => p.meta.categoria === "NPC")],
    ["dioses", "Dioses", kind("dios")],
    ["criaturas", "Criaturas", kind("criatura")]
  ].filter(([, , entries]) => entries.length).map(([id, title, entries]) => ({id, title, entries}));
  const group = (id, label) => groups.some(g => g.id === id) && section(id, label);
  const gods = group("dioses", "Dioses");
  const creature = group("criaturas", "Criaturas");
  const dropdown = (label, ...entries) => ({label, entries: list(...entries)});
  const menu = [
    dropdown("Mundos", drak, geo, tinker, get("sylvania", "Sylvania"), get("Tinkerbell"),
      story && {...story, label:"Historia"}),
    dropdown("Personajes", characters, players, group("activos","Personajes jugables"), npcs, gods, creature),
    spells,
    dropdown("Reglas", rules, forts, get("Instalaciones básicas"), get("Instalaciones especiales"), sources)
  ].filter(item => item && (!item.entries || item.entries.length));

  const related = {};
  if (drak) related[drak.url] = [
    { title: "Guía del mundo", links: list(geo, npcs, pantheon, ...kind("faccion"), ...kind("objeto"), ...kind("criatura")) },
    { title: "Historia", id:"historia", links: events }
  ];
  if (tinker) related[tinker.url] = [{title:"Asentamientos", links:list(get("sylvania","Sylvania"),get("Tinkerbell"))}];
  if (npcs) related[npcs.url] = [{links:[characters]}];
  if (players) related[players.url] = [{links:[characters]}];
  if (pantheon) related[pantheon.url] = [{links:list(gods, get("Tiamat"))}];

  const levels = new Map(), classes = new Map();
  for (const p of kind("indice")) {
    if (p.meta.nivel_hechizo != null) levels.set(p.meta.nivel_hechizo, p);
    if (p.meta.tipo_indice === "hechizos_clase") classes.set(p.meta.clase, p);
  }
  const paths = { [characters.url]: { trail: [home, characters] } };
  for (const p of pages) {
    const m = p.meta;
    let parents = [], label = p.label, via = [], level;
    if (m.tipo === "hechizo") {
      const index = levels.get(m.nivel);
      level = m.nivel === 0 ? "Trucos" : "Nivel " + m.nivel;
      parents = [spells, index && {url:index.url, label:level}];
      via = (m.clases || []).filter(c => classes.has(c)).map(c => [c, classes.get(c).url]);
    } else if (m.tipo === "indice" && m.tipo_indice?.startsWith("hechizos") && p.url !== spells?.url) {
      parents = [spells];
      label = p.label.replace(/^Hechizos - /,"");
    } else if (m.tipo === "regla" && p.url !== rules?.url) {
      parents = [rules, m.categoria === "Bastiones" && p.url !== forts?.url && forts];
    } else if (m.tipo === "jugador") parents = [players];
    else if (m.tipo === "personaje") {
      parents = m.categoria === "PC" ? [characters, get("Jugador - " + m.jugador)] : [drak, npcs];
    } else if (m.tipo === "dios") parents = [characters, gods];
    else if (m.tipo === "criatura") parents = [characters, creature];
    else if (m.tipo === "mundo") label = m.nombre_mundo || label;
    else if (m.mundo === "Tinker") parents = [tinker, m.tipo === "lugar" && cities];
    else if (m.mundo === "Drakland") parents = [drak, m.tipo === "lugar" && geo];

    paths[p.url] = {
      trail: [home, ...parents.filter(x => x && x.url !== p.url), {url:p.url, label}],
      via, level, spellClass: m.tipo_indice === "hechizos_clase" && m.clase
    };
  }
  const card = (link, icon, label, description) => link && {url:link.url,icon,label,description};
  return {
    menu, paths, groups, related, npcs, pantheon,
    worlds: list(card(drak,"castle","Drakland","Regiones, facciones y panteón"),
      card(tinker,"trees","Tinker","Sylvania y Tinkerbell")),
    shortcuts: list(card(characters,"users","Personajes","Héroes, NPCs y dioses"),
      card(players,"dices","Jugadores","La mesa y sus fichas"),
      card(story,"scroll-text","Historia","Relatos de campaña"),
      card(spells,"sparkles","Hechizos","Por nivel y por clase"),
      card(rules,"book-open","Reglas rápidas","Consultas de la mesa"),
      card(forts,"shield","Bastiones","Turnos e instalaciones"))
  };
}

// Solo se retiran entradas pendientes de navegación en el HTML generado.
// Los párrafos narrativos y las notas de origen se mantienen intactos.
function tidyNavigation(html) {
  if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) return html;
  if (!html.includes("wiki-home") && !/pendiente/i.test(html)) return html;
  return html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/i, fragment => {
    const root = parse(fragment);
    const main = root.querySelector("main");
    const home = main.querySelector(".wiki-home");
    const rendered = new Set(home?.querySelectorAll("a").map(a=>a.getAttribute("href")));
    const review = new Set();
    for (const box of main.querySelectorAll('.callout[data-callout="nav"], .callout[data-callout="tinker-nav"]')) {
      for (const li of box.querySelectorAll("li")) {
        const link = li.querySelector("a");
        if (link ? rendered.has(link.getAttribute("href")) : /\(pendiente\)\s*$/i.test(li.text)) li.remove();
      }
      if (!box.querySelector("li, a, img") && !box.querySelector(".callout-content")?.text.trim()) {
        review.add(box);
      }
    }
    if (main.querySelector("h1#reglas-rapidas")) {
      for (const box of main.querySelectorAll('.callout[data-callout="note"]')) {
        const marker = box.querySelector(".callout-content p");
        if (/^pendiente$/i.test(marker?.text.trim()) && !box.querySelector("a")) review.add(box);
      }
    }
    if (review.size) {
      const heads = new Set();
      for (const el of review) {
        const h = el.previousElementSibling;
        if (h?.tagName === "H2") heads.add(h);
        el.remove();
      }
      for (const h of heads) {
        const next = h.nextElementSibling;
        if (!next || ["HR", "H2"].includes(next.tagName) || next.classList.contains("wiki-home")) h.remove();
      }
      for (const hr of main.querySelectorAll("hr")) {
        if (hr.previousElementSibling?.tagName === "HR" || hr.nextElementSibling?.classList.contains("wiki-home")) hr.remove();
      }
    }
    return root.toString();
  });
}

module.exports = { buildWiki, tidyNavigation };
