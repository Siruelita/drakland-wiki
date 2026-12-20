const path = require("node:path");
const { globSync } = require("glob");
const { buildWiki, tidyNavigation } = require("./wiki");

function userMarkdownSetup(md) {
  // Digital Garden a veces deja ![[retrato.png]] sin convertir al publicar.
  // Solo resolvemos nombres únicos entre las imágenes que ya son públicas.
  const images = new Map();
  const cwd = path.join(__dirname, "../site/img/user");
  for (const file of globSync("**/*", { cwd, nodir: true, posix: true })) {
    if (!/\.(png|jpe?g|gif|avif|webp)$/i.test(file)) continue;
    const name = path.posix.basename(file);
    const url = "/img/user/" + file.split("/").map(encodeURIComponent).join("/");
    images.set(name, images.has(name) ? null : url);
  }

  md.inline.ruler.before("image", "garden-image", (state, silent) => {
    if (!state.src.startsWith("![[", state.pos)) return false;
    const match = /^!\[\[([^\[\]|\r\n]+)\]\]/.exec(state.src.slice(state.pos, state.posMax));
    if (!match) return false;
    const name = match[1].trim();
    const url = images.get(name);
    if (!url) return false;

    if (!silent) {
      const image = state.push("image", "img", 0);
      image.attrs = [["src", url], ["alt", ""]];
      image.content = name;
      const label = new state.Token("text", "", 0);
      label.content = name;
      image.children = [label];
    }
    state.pos += match[0].length;
    return true;
  });
}
function userEleventySetup(eleventyConfig) {
  // Evita cargar el visor al pasar el cursor por los enlaces de la wiki.
  eleventyConfig.addGlobalData("dgLinkPreview", false);
  eleventyConfig.addCollection("wiki", api => buildWiki(api.getFilteredByTag("note")));
  eleventyConfig.addTransform("wiki-navigation", tidyNavigation);
}
exports.userMarkdownSetup = userMarkdownSetup;
exports.userEleventySetup = userEleventySetup;
