const showdown = require('showdown');
const pug = require('pug');
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { execSync } = require('child_process');

function processGoatBlocks(html) {
  // Find all goat code blocks and convert to SVG using the goat CLI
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

const converter = new showdown.Converter({
  tables: true,
  strikethrough: true,
  tasklists: true,
  simplifiedAutoLink: true,
  maxNesting: 20
});
const file = process.argv[2];
const DEST = process.argv[3];

const base = path.basename(file, '.md');
const fileContent = fs.readFileSync(file, 'utf8');

// Parse frontmatter and body
const { data: frontmatter, content: mdContent } = matter(fileContent);

// Only convert the body MD to HTML
let htmlContent;
{
  const origError = console.error;
  console.error = (...args) => {
    if (!/maximum nesting/.test(args[0])) origError.apply(console, args);
  };
  htmlContent = converter.makeHtml(mdContent);
  console.error = origError;
}

// Convert goat code blocks to SVG
htmlContent = processGoatBlocks(htmlContent);

// Extract frontmatter data
const title = frontmatter.title || base.replace(/_/g, ' ');
const date = frontmatter.date || '';
const description = frontmatter.description || '';
const tags = Array.isArray(frontmatter.tags) ? frontmatter.tags : [];

let tagsHtml = '';
if (tags.length > 0) {
  tagsHtml = '<p class="tags">Tagged: ' +
    tags.map(t => {
      const slug = t.toLowerCase().replace(/[\s/]+/g, '-').replace(/[^a-z0-9-]/g, '');
      return `<a href="/tags/${slug}.html">${t}</a>`;
    }).join(', ') +
    '</p>';
}

// Extract category from DEST path
const destParts = DEST.split('/');
const category = destParts[destParts.length - 2];

// Create wrapper Pug template
const pugContent = `extends ../../../layout.pug
block vars
  - var page = "${category}"
  - var title = "${title.replace(/"/g, '\\"')}"
  - var date = "${date}"
  - var description = "${description.replace(/"/g, '\\"')}"
block content
  article.post
    h1= title
    .meta
      time(datetime=date) Published: #{date}
    p.description= description
    section.post-body
      != contentHtml
    != tagsHtml
`;

// Render pug
const html = pug.render(pugContent, {
  title: title,
  date: date,
  description: description,
  contentHtml: htmlContent,
  tagsHtml: tagsHtml,
  filename: path.resolve(`src/html/content/${category}/${base}.pug`) 
});

fs.mkdirSync(DEST, { recursive: true });
const outputFile = path.join(DEST, `${base}.html`);
fs.writeFileSync(outputFile, html);
