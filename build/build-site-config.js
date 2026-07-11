const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const configPath = "src/site.yaml";
const contentDir = process.argv[2] || "/tmp/content-repo";
const varsOut = "src/html/includes/_site-vars.pug";
const footerOut = "src/html/includes/footer.pug";
const homeRightOut = "src/html/includes/_home-right.pug";
const navLinksOut = "src/html/includes/_nav-links.pug";
const homePostsOut = "src/html/includes/_home-posts.pug";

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

let footerPug = "footer\n";
footerPug += T + "details.footer-toggle(open)\n";
footerPug += T + T + "summary\n";
footerPug += T + T + T + "span.arr-up ^\n";
footerPug += T + T + T + "span.arr-down ⌄\n";
footerPug += T + T + ".footer-content\n";
const social = config.social || [];
if (social.length > 0) {
  footerPug += T + T + T + "ul.social-links\n";
  for (const s of social) {
    const safeUrl = s.url.replace(/"/g, "&quot;");
    const safeName = (s.name || "").replace(/"/g, "&quot;");
    footerPug += T + T + T + T + "li\n";
    footerPug += T + T + T + T + T + `a(href="${safeUrl}" aria-label="${safeName}" title="${safeName}")\n`;
    footerPug += T + T + T + T + T + T + `i(class="${s.icon}")\n`;
  }
}
if (config.footer) {
  footerPug += T + T + T + `p ${config.footer}\n`;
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
  homeRightPug += `  .gpg-header\n`;
  homeRightPug += `    h2 GPG Public Key\n`;
  homeRightPug += `    button.copy-btn Copy\n`;
  homeRightPug += `  .gpg-body\n`;
  homeRightPug += `    pre#gpg-key-text\n`;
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

if (config.social && config.social.length > 0) {
  homeRightPug += `section.social-profile\n`;
  homeRightPug += `  ul.social-links\n`;
  for (const s of config.social) {
    const safeUrl = s.url.replace(/"/g, "&quot;");
    const safeName = (s.name || "").replace(/"/g, "&quot;");
    homeRightPug += `    li: a(href="${safeUrl}" aria-label="${safeName}" title="${safeName}")\n`;
    homeRightPug += `      i(class="${s.icon}")\n`;
  }
  if (config.rss) {
    homeRightPug += `    li.rss-link: a(href="/rss.xml" aria-label="RSS Feed" title="RSS Feed")\n`;
    homeRightPug += `      i(class="fa-solid fa-rss")\n`;
  }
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
      navPug += `li: a(href="${safeUrl}" aria-label="${safeName}") #[i(class="${icon}")]\n`;
    } else {
      navPug += `li: a(href="${safeUrl}" class=(page === "${pageId}" ? "active" : "") aria-label="${safeName}") #[i(class="${icon}")]\n`;
    }
  } else {
    // Text only
    if (item.external) {
      navPug += `li: a(href="${safeUrl}") ${safeName}\n`;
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
    postsPug += `.home-cards\n`;
    for (const p of recent) {
      postsPug += `  a.card(href="${p.url}")\n`;
      postsPug += `    span.card-title ${p.title}\n`;
      if (p.date) postsPug += `    span.card-date ${p.date}\n`;
    }
  }
}

fs.writeFileSync(homePostsOut, postsPug);

console.log("Site config generated");
