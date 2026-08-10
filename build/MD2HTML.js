const showdown = require('showdown');
const pug = require('pug');
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const yaml = require('js-yaml');
const { execSync } = require('child_process');

function slugify(str) {
  return str.toLowerCase().replace(/[\s]+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function sanitizeFilename(name) {
  return name.replace(/[\s]+/g, '-');
}

function processGoatBlocks(html) {
  const goatRegex = /<pre><code class="goat language-goat">([\s\S]*?)<\/code><\/pre>/g;
  return html.replace(goatRegex, (match, content) => {
    const decoded = content
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"');
    try {
      const svg = execSync('goat', { input: decoded, encoding: 'utf8', timeout: 5000 });
      return `<div class="goat-diagram">\n${svg.trim()}\n</div>`;
    } catch (e) {
      console.warn('goat CLI failed, keeping raw code block:', e.message);
      return match;
    }
  });
}

function formatDate(raw) {
  if (!raw) return { iso: '', display: '' };
  const d = new Date(raw);
  if (isNaN(d.getTime())) return { iso: '', display: raw };
  const iso = d.toISOString().split('T')[0];
  const display = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  return { iso, display };
}

const configPath = path.resolve('src/site.yaml');
let siteUrl = '';
if (fs.existsSync(configPath)) {
  const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
  siteUrl = config.site_url || '';
}

const converter = new showdown.Converter({
  tables: true,
  strikethrough: true,
  tasklists: true,
  simplifiedAutoLink: true,
  maxNesting: 20
});
const file = process.argv[2];
const DEST = process.argv[3];

const baseRaw = path.basename(file, '.md');
const base = sanitizeFilename(baseRaw);
const fileContent = fs.readFileSync(file, 'utf8');

const { data: frontmatter, content: mdContent } = matter(fileContent);

let htmlContent;
{
  const origError = console.error;
  console.error = (...args) => {
    if (!/maximum nesting/.test(args[0])) origError.apply(console, args);
  };
  htmlContent = converter.makeHtml(mdContent);
  console.error = origError;
}

htmlContent = processGoatBlocks(htmlContent);

const title = frontmatter.title || baseRaw.replace(/_/g, ' ');
const rawDate = frontmatter.date || '';
const { iso: dateIso, display: dateDisplay } = formatDate(rawDate);
const description = frontmatter.description || '';
const tags = Array.isArray(frontmatter.tags) ? frontmatter.tags : [];
const tagsDesc = tags.length > 0 ? '. Topics: ' + tags.join(', ') : '';
const fullDescription = description ? description + tagsDesc : tagsDesc.replace('. Topics: ', 'Topics: ');

let tagsHtml = '';
if (tags.length > 0) {
  tagsHtml = '<p class="tags">Tagged: ' +
    tags.map(t => {
      const slug = slugify(t);
      return `<a href="/tags/${slug}.html">${t}</a>`;
    }).join(', ') +
    '</p>';
}

const destParts = DEST.split('/');
const category = destParts[destParts.length - 2];
const pageUrl = `/${category}/${base}.html`;
const canonical = siteUrl + pageUrl;

const safeTitle = title.replace(/"/g, '\\"').replace(/`/g, '\\`');
const safeDesc = fullDescription.replace(/"/g, '\\"').replace(/`/g, '\\`');

const pugContent = `extends ../../../layout.pug
block vars
  - var page = "${category}"
  - var title = "${safeTitle}"
  - var date = "${dateIso}"
  - var dateDisplay = "${dateDisplay}"
  - var description = "${safeDesc}"
  - var pageUrl = "${pageUrl}"
  - var canonical = "${canonical}"
block head_extra
  meta(property="og:type" content="article")
block content
  article.post
    h1= title
    .meta
      time(datetime=date) #{dateDisplay ? 'Published: ' + dateDisplay : ''}
    p.description= description
    section.post-body
      != contentHtml
    != tagsHtml
`;

const html = pug.render(pugContent, {
  title: title,
  date: dateIso,
  dateDisplay: dateDisplay,
  description: fullDescription,
  contentHtml: htmlContent,
  tagsHtml: tagsHtml,
  pageUrl: pageUrl,
  canonical: canonical,
  filename: path.resolve(`src/html/content/${category}/${base}.pug`)
});

fs.mkdirSync(DEST, { recursive: true });
const outputFile = path.join(DEST, `${base}.html`);
fs.writeFileSync(outputFile, html);
