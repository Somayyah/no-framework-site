const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const matter = require("gray-matter");

const configPath = "src/site.yaml";
const contentDir = process.argv[2] || "/tmp/content-repo";
const rssOut = "public/rss.xml";

function sanitizeFilename(name) {
  return name.replace(/[\s]+/g, '-');
}

const config = yaml.load(fs.readFileSync(configPath, "utf8"));
if (!config.rss) {
  console.log("RSS disabled in site.yaml — skipping");
  process.exit(0);
}

const siteUrl = config.site_url || "";
const siteTitle = config.title || "";
const siteDesc = config.tagline || "";

function toRSSDate(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  return d.toUTCString();
}

function isValidDate(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime());
}

// Collect posts
const postsDir = path.join(contentDir, "posts");
const posts = [];

if (fs.existsSync(postsDir)) {
  for (const f of fs.readdirSync(postsDir)) {
    if (!f.endsWith(".md") || f.startsWith("_")) continue;
    const raw = fs.readFileSync(path.join(postsDir, f), "utf8");
    const { data: fm, content: body } = matter(raw);
    const title = fm.title || path.basename(f, ".md").replace(/_/g, " ");
    const date = fm.date ? String(fm.date) : "";
    const desc = fm.description || body.replace(/<[^>]*>/g, '').trim().substring(0, 300) || "";
    const slug = sanitizeFilename(path.basename(f, ".md")) + ".html";
    posts.push({ title, date, desc, slug });
  }
}

posts.sort((a, b) => {
  const da = isValidDate(a.date) ? new Date(a.date).getTime() : 0;
  const db = isValidDate(b.date) ? new Date(b.date).getTime() : 0;
  return db - da;
});
const recent = posts.slice(0, 20);

const items = recent
  .map((p) => {
    const url = `${siteUrl}/posts/${p.slug}`;
    const pubDate = isValidDate(p.date) ? toRSSDate(p.date) : "";
    const desc = p.desc
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const safeTitle = p.title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return `    <item>
      <title>${safeTitle}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${desc}</description>
    </item>`;
  })
  .join("\n");

const now = toRSSDate(new Date().toISOString());

const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${siteTitle}</title>
    <link>${siteUrl}</link>
    <description>${siteDesc}</description>
    <lastBuildDate>${now}</lastBuildDate>
    <atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;

fs.writeFileSync(rssOut, rss);
console.log(`RSS generated: ${recent.length} items → ${rssOut}`);
