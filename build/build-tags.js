const fs = require("fs");
const pug = require("pug");
const path = require("path");
const matter = require("gray-matter");

const contentDir = process.argv[2] || "/tmp/content-repo";
const dist = "public/";
const tagDir = dist + "tags";
const templatePath = "src/html/content/tags/tag-page.pug";

function sanitizeFilename(name) {
  return name.replace(/[\s]+/g, '-');
}

function slugify(str) {
  return str.toLowerCase().replace(/[\s]+/g, "-").replace(/[^a-z0-9-]/g, "");
}

// Read tags.json for metadata
let tagsMeta = {};
const tagsJsonPath = path.join(contentDir, "tags.json");
if (fs.existsSync(tagsJsonPath)) {
  tagsMeta = JSON.parse(fs.readFileSync(tagsJsonPath, "utf8"));
}

// Scan MD files from all content categories
const categories = ["posts", "projects", "side-ventures", "portal"];
const tagMap = {}; // tag_slug -> [{title, date, url}]

for (const cat of categories) {
  const catDir = path.join(contentDir, cat);
  if (!fs.existsSync(catDir)) continue;

  const files = fs.readdirSync(catDir).filter(f => f.endsWith(".md") && !f.startsWith("_"));
  for (const file of files) {
    const filePath = path.join(catDir, file);
    const raw = fs.readFileSync(filePath, "utf8");
    const { data: fm } = matter(raw);

    if (!fm.tags || !Array.isArray(fm.tags)) continue;

    const title = fm.title || path.basename(file, ".md").replace(/_/g, " ");
    const date = fm.date ? new Date(fm.date).toISOString().split("T")[0] : "";
    const url = `/${cat}/${sanitizeFilename(path.basename(file, ".md"))}.html`;

    for (const tag of fm.tags) {
      const slug = slugify(tag);
      if (!tagMap[slug]) tagMap[slug] = [];
      tagMap[slug].push({ title, date, url });
    }
  }
}

// Sort posts within each tag by date descending
for (const slug of Object.keys(tagMap)) {
  tagMap[slug].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

// Generate tag pages
fs.mkdirSync(tagDir, { recursive: true });

for (const [slug, posts] of Object.entries(tagMap)) {
  let meta = tagsMeta[slug] || {};
  if (!meta.title) {
    const altKey = slug.replace(/-/g, ' ');
    for (const key of Object.keys(tagsMeta)) {
      if (key.toLowerCase() === slug.toLowerCase() ||
          key.toLowerCase() === altKey.toLowerCase()) {
        meta = tagsMeta[key];
        break;
      }
    }
  }
  const tagTitle = meta.title || slug;
  const tagDescription = meta.description || "";
  const tagName = slug;

  const html = pug.renderFile(templatePath, {
    tagName,
    tagTitle,
    tagDescription,
    posts
  });

  fs.writeFileSync(path.join(tagDir, `${slug}.html`), html);
}

// Write a JSON manifest so build.js (tags listing) can use the tag list
const tagList = Object.keys(tagMap).sort();
fs.writeFileSync(path.join(tagDir, "tags-manifest.json"), JSON.stringify(tagList));

console.log(`Generated ${tagList.length} tag pages`);
