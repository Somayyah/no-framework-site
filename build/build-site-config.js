const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const configPath = "src/site.yaml";
const contentDir = process.argv[2] || "/tmp/content-repo";
const varsOut = "src/html/includes/_site-vars.pug";
const footerOut = "src/html/includes/footer.pug";
const homeRightOut = "src/html/includes/_home-right.pug";
const homeSocialOut = "src/html/includes/_home-social.pug";
const navLinksOut = "src/html/includes/_nav-links.pug";
const homePostsOut = "src/html/includes/_home-posts.pug";
const homeSayingOut = "src/html/includes/_home-saying.pug";
const homeCowsayOut = "src/html/includes/_home-cowsay.pug";
const misclOut = "src/html/includes/miscl.pug";

const matter = require("gray-matter");

const config = yaml.load(fs.readFileSync(configPath, "utf8"));

//
// _site-vars.pug — global variables
//
let varsPug = "";
if (config.title) varsPug += `- var siteTitle = "${config.title.replace(/"/g, '\\"')}"\n`;
if (config.tagline) varsPug += `- var siteTagline = "${config.tagline.replace(/"/g, '\\"')}"\n`;
if (config.site_url) varsPug += `- var siteUrl = "${config.site_url}"\n`;
if (config.rss) varsPug += `- var hasRss = true\n`;
// Only set avatar if the file actually exists in the content repo
let avatarImg = "";
if (config.avatar) {
  const avatarPath = path.join(contentDir, config.avatar);
  if (fs.existsSync(avatarPath)) {
    varsPug += `- var siteAvatar = "${config.avatar}"\n`;
  }
}
// Logo: exists → use image, missing → show placeholder
if (config.logo) {
  const logoPath = path.join(contentDir, config.logo);
  if (fs.existsSync(logoPath)) {
    varsPug += `- var siteLogo = "${config.logo}"\n`;
  }
}
fs.writeFileSync(varsOut, varsPug.trimEnd());

//
// footer.pug — full footer generated from site.yaml
// Uses tabs to match the rest of the project's Pug indentation style
//
const T = "\t";

let footerPug = "footer.footer\n";
if (config.footer) {
  const footerText = config.footer.replace(/\{year\}/g, new Date().getFullYear());
  footerPug += T + T + `p ${footerText}\n`;
}

fs.writeFileSync(footerOut, footerPug);

//
// _home-right.pug — homepage right column (GPG key + social)
//
let homeRightPug = "";
const gpgPath = config.gpg_key
  ? path.join(contentDir, config.gpg_key)
  : null;

if (gpgPath && fs.existsSync(gpgPath)) {
  const gpgContent = fs.readFileSync(gpgPath, "utf8");
  const escaped = gpgContent
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  homeRightPug += `section.gpg-key\n`;
  homeRightPug += `  header.gpg-header\n`;
  homeRightPug += `    h2 GPG Public Key\n`;
  homeRightPug += `    button.copy-btn Copy\n`;
  homeRightPug += `  pre#gpg-key-text\n`;
  const lines = escaped.split("\n");
  for (const l of lines) {
    homeRightPug += `      | ${l}\n`;
  }
  homeRightPug += `  script.\n`;
  homeRightPug += `    document.querySelector('.copy-btn').addEventListener('click',function(){var t=document.getElementById('gpg-key-text').textContent;navigator.clipboard.writeText(t).then(function(){var b=document.querySelector('.copy-btn');b.textContent='Copied!';setTimeout(function(){b.textContent='Copy'},2000)})})\n`;
  if (config.gpg_fingerprint) {
    homeRightPug += `  p.fingerprint ${config.gpg_fingerprint}\n`;
  }
}

let homeSocialPug = "";
if (config.social && config.social.length > 0) {
  homeSocialPug += `section.social\n`
  homeSocialPug += `  ul.social-links\n`;
  for (const s of config.social) {
    const safeUrl = s.url.replace(/"/g, "&quot;");
    const safeName = (s.name || "").replace(/"/g, "&quot;");
    homeSocialPug += `    li: a(href="${safeUrl}" rel="noopener noreferrer" aria-label="${safeName}" title="${safeName}")\n`;
    homeSocialPug += `      i(class="${s.icon}")\n`;
  }
  
  if (config.rss) {
    homeSocialPug += `    li.rss-link: a(href="/rss.xml" aria-label="RSS Feed" title="RSS Feed")\n`;
    homeSocialPug += `      i(class="fa-solid fa-rss")\n`;
  }
}

fs.writeFileSync(homeSocialOut, homeSocialPug);

if (config.cowsay) {
  const emailAddr = (config.social || []).find(s => s.name === 'Email')?.url?.replace('mailto:', '') || '';
  const emailHtml = emailAddr
    ? `  a.contact-link(href="mailto:${emailAddr}") ${emailAddr}\n`
    : '';
  homeRightPug += `  section.contact-me\n`;
  homeRightPug += `    h2 Get in Touch\n`;
  homeRightPug += `    p Have something to say? Send an email, \n`;
  homeRightPug += "    " + emailHtml + '\n';
  homeRightPug += `    p.contact-note You can encrypt your message using the GPG key above.\n`;
  homeRightPug += `// include _home-cowsay\n`;
}

fs.writeFileSync(homeRightOut, homeRightPug);

//
// _nav-links.pug — nav bar links generated from site.yaml
//
let navPug = "";
const navItems = config.nav || [];
for (const item of navItems) {
  const safeName = (item.name || "").replace(/"/g, "&quot;");
  const safeUrl = item.url.replace(/"/g, "&quot;");
  const pageId = item.page || "";
  const icon = item.icon || "";

  if (icon) {
    // Icon only — hide text, show aria-label
    if (item.external) {
      navPug += `li: a(href="${safeUrl}" rel="noopener noreferrer" aria-label="${safeName}") #[i(class="${icon}")]\n`;
    } else {
      navPug += `li: a(href="${safeUrl}" class=(page === "${pageId}" ? "active" : "") aria-label="${safeName}") #[i(class="${icon}")]\n`;
    }
  } else {
    // Text only
    if (item.external) {
      navPug += `li: a(href="${safeUrl}" rel="noopener noreferrer") ${safeName}\n`;
    } else {
      navPug += `li: a(href="${safeUrl}" class=(page === "${pageId}" ? "active" : "")) ${safeName}\n`;
    }
  }
}

fs.writeFileSync(navLinksOut, navPug);

//
// _home-posts.pug — recent post cards for the homepage
//
let postsPug = "";
const postsDir = path.join(contentDir, "posts");
if (fs.existsSync(postsDir)) {
  const postFiles = fs.readdirSync(postsDir)
    .filter(f => f.endsWith(".md") && !f.startsWith("_"));

  const posts = [];
  for (const f of postFiles) {
    const raw = fs.readFileSync(path.join(postsDir, f), "utf8");
    const { data: fm } = matter(raw);
    const title = fm.title || path.basename(f, ".md").replace(/_/g, " ");
    const date = fm.date ? new Date(fm.date).toISOString().split("T")[0] : "";
    const desc = fm.description || "";
    const url = `/posts/${path.basename(f, ".md")}.html`;
    posts.push({ title, date, desc, url });
  }

  posts.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const recent = posts.slice(0, 5);

  if (recent.length > 0) {
    postsPug += `h2 Recent Posts\n`;
    postsPug += `nav.home-cards(aria-label="Recent posts")\n`;
    for (const p of recent) {
      postsPug += `  a.card(href="${p.url}")\n`;
      postsPug += `  span.card-title ${p.title} .... \n`;
      if (p.date) postsPug += `    span.card-date ${p.date}\n`;
    }
  }
}

fs.writeFileSync(homePostsOut, postsPug);

//
// _home-saying.pug — ASCII art: "ANY FOOL CAN MAKE..."
//
let sayingPug = "";
if (config.saying) {
  const lines = [
    " █████  ███    ██ ██    ██     ███████  ██████   ██████  ██           ██████  █████  ███    ██     ███    ███  █████  ██   ██ ███████     ███████  ██████  ███    ███ ███████ ████████ ██   ██ ██ ███    ██  ██████  ",
    "██   ██ ████   ██  ██  ██      ██      ██    ██ ██    ██ ██          ██      ██   ██ ████   ██     ████  ████ ██   ██ ██  ██  ██          ██      ██    ██ ████  ████ ██         ██    ██   ██ ██ ████   ██ ██       ",
    "███████ ██ ██  ██   ████       █████   ██    ██ ██    ██ ██          ██      ███████ ██ ██  ██     ██ ████ ██ ███████ █████   █████       ███████ ██    ██ ██ ████ ██ █████      ██    ███████ ██ ██ ██  ██ ██   ███ ",
    "██   ██ ██  ██ ██    ██        ██      ██    ██ ██    ██ ██          ██      ██   ██ ██  ██ ██     ██  ██  ██ ██   ██ ██  ██  ██               ██ ██    ██ ██  ██  ██ ██         ██    ██   ██ ██ ██  ██ ██ ██    ██ ",
    "██   ██ ██   ████    ██        ██       ██████   ██████  ███████      ██████ ██   ██ ██   ████     ██      ██ ██   ██ ██   ██ ███████     ███████  ██████  ██      ██ ███████    ██    ██   ██ ██ ██   ████  ██████  ",
    "                                                                                                                                                                                                                     ",
    "                                                                                                                                                                                                                     ",
    "                         ██████  ██████  ███    ███ ██████  ██      ██  ██████  █████  ████████ ███████ ██████         ██ ████████     ████████  █████  ██   ██ ███████ ███████      █████                           ",
    "                        ██      ██    ██ ████  ████ ██   ██ ██      ██ ██      ██   ██    ██    ██      ██   ██        ██    ██           ██    ██   ██ ██  ██  ██      ██          ██   ██                          ",
    "                        ██      ██    ██ ██ ████ ██ ██████  ██      ██ ██      ███████    ██    █████   ██   ██        ██    ██           ██    ███████ █████   █████   ███████     ███████                          ",
    "                        ██      ██    ██ ██  ██  ██ ██      ██      ██ ██      ██   ██    ██    ██      ██   ██        ██    ██           ██    ██   ██ ██  ██  ██           ██     ██   ██                          ",
    "                         ██████  ██████  ██      ██ ██      ███████ ██  ██████ ██   ██    ██    ███████ ██████  ██     ██    ██           ██    ██   ██ ██   ██ ███████ ███████     ██   ██                          ",
    "                                                                                                                                                                                                                     ",
    "                                                                                                                                                                                                                     ",
    "                     ██████  ███████ ███    ██ ██ ██    ██ ███████     ████████  ██████      ███    ███  █████  ██   ██ ███████     ██ ████████     ███████ ██ ███    ███ ██████  ██      ███████                    ",
    "                    ██       ██      ████   ██ ██ ██    ██ ██             ██    ██    ██     ████  ████ ██   ██ ██  ██  ██          ██    ██        ██      ██ ████  ████ ██   ██ ██      ██                         ",
    "                    ██   ███ █████   ██ ██  ██ ██ ██    ██ ███████        ██    ██    ██     ██ ████ ██ ███████ █████   █████       ██    ██        ███████ ██ ██ ████ ██ ██████  ██      █████                      ",
    "                    ██    ██ ██      ██  ██ ██ ██ ██    ██      ██        ██    ██    ██     ██  ██  ██ ██   ██ ██  ██  ██          ██    ██             ██ ██ ██  ██  ██ ██      ██      ██                         ",
    "                     ██████  ███████ ██   ████ ██  ██████  ███████        ██     ██████      ██      ██ ██   ██ ██   ██ ███████     ██    ██        ███████ ██ ██      ██ ██      ███████ ███████                    ",
  ];
  sayingPug += `pre.saying\n`;
  for (const l of lines) {
    sayingPug += `  | ${l}\n`;
  }
}
fs.writeFileSync(homeSayingOut, sayingPug);

//
// _home-cowsay.pug — turtle/cowsay ASCII art
//
let cowsayPug = "";
if (config.cowsay) {
  const lines = [
    " _________________________________________",
    "( Fines mean its legal for those who can )",
    "( afford it                               )",
    " -----------------------------------------",
    "   o         ,        ,",
    "    o       /(        )`",
    "     o      \\ \\___   / |",
    "            /- _  `-/  '",
    "           (/\\/ \\ \\   /\\",
    "           / /   | `    \\",
    "           O O   ) /    |",
    "           `-^--'`<     '",
    "          (_.)  _  )   /",
    "           `.___/`    /",
    "             `-----' /",
    "<----.     __ / __   \\",
    "<----|====O)))==) \\) /====",
    "<----'    `--' `.__,' \\",
    "             |        |",
    "              \\       /",
    "        ______( (_  / \\______",
    "      ,'  ,-----'   |        \\",
    "      `--{__________)        \\/",
  ];
  cowsayPug += `pre.cowsay\n`;
  for (let l of lines) {
    l = l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    cowsayPug += `  | ${l}\n`;
  }
}
fs.writeFileSync(homeCowsayOut, cowsayPug);

//
// miscl.pug — my favorite buttons and sites
//
let misclPug = "";

if (config.buttons) {
  misclPug += `section.miscl\n`;
  misclPug += `  section.favorite-sites\n`;
  misclPug += `    h2 My favorite websites\n`;
  misclPug += `    ul.sites\n`;
  for (const site of config.buttons) {
    const embedd = site.embedd || "";
    misclPug += `      li.site\n`;
    misclPug += `        | ${embedd}\n`;
  }
}

fs.writeFileSync(misclOut, misclPug);
console.log("Site config generated");
