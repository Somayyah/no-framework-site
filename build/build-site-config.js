const fs = require("fs");
const yaml = require("js-yaml");

const configPath = "src/site.yaml";
const varsOut = "src/html/includes/_site-vars.pug";
const footerOut = "src/html/includes/footer.pug";

const config = yaml.load(fs.readFileSync(configPath, "utf8"));

//
// _site-vars.pug — global variables
//
let varsPug = "";
if (config.title) varsPug += `- var siteTitle = "${config.title.replace(/"/g, '\\"')}"\n`;
if (config.tagline) varsPug += `- var siteTagline = "${config.tagline.replace(/"/g, '\\"')}"\n`;
fs.writeFileSync(varsOut, varsPug.trimEnd());

//
// footer.pug — full footer generated from site.yaml
// Uses tabs to match the rest of the project's Pug indentation style
//
const T = "\t";

let footerPug = "footer\n";
const social = config.social || [];
if (social.length > 0) {
  footerPug += T + "ul.social-links\n";
  for (const s of social) {
    const safeUrl = s.url.replace(/"/g, "&quot;");
    const safeName = (s.name || "").replace(/"/g, "&quot;");
    footerPug += T + T + "li\n";
    footerPug += T + T + T + `a(href="${safeUrl}" aria-label="${safeName}" title="${safeName}")\n`;
    footerPug += T + T + T + T + `i(class="${s.icon}")\n`;
  }
}
if (config.footer) {
  footerPug += T + `p ${config.footer}\n`;
}

fs.writeFileSync(footerOut, footerPug);

console.log("Site config generated");
