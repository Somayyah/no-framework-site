const fs = require("fs");
const pug = require('pug');
const path = require('path');
const matter = require('gray-matter');
const yaml = require('js-yaml');
const pugPath = "src/html/content/";
const dist = "public/";
const contentDir = process.argv[2] || "/tmp/content-repo";
const dirs = ["posts", "portal", "projects", "side-ventures", "tags"];

function sanitizeFilename(name) {
  return name.replace(/[\s]+/g, '-');
}

const configPath = path.resolve('src/site.yaml');
let siteUrl = 'https://cautious-decision2342325.surge.sh';
if (fs.existsSync(configPath)) {
  const config = yaml.load(fs.readFileSync(configPath, 'utf8'));
  siteUrl = config.site_url || siteUrl;
}

// Build a map of filename -> { title, date } from MD frontmatter
function buildMetaMap() {
  const metaMap = {};
  for (const cat of ["posts", "portal", "projects", "side-ventures"]) {
    const catDir = path.join(contentDir, cat);
    if (!fs.existsSync(catDir)) continue;
    const mdFiles = fs.readdirSync(catDir).filter(f => f.endsWith('.md') && !f.startsWith('_'));
    for (const f of mdFiles) {
      const raw = fs.readFileSync(path.join(catDir, f), 'utf8');
      const { data: fm } = matter(raw);
      const htmlName = sanitizeFilename(path.basename(f, '.md')) + '.html';
      const title = fm.title || '';
      const date = fm.date ? new Date(fm.date).toISOString().split('T')[0] : '';
      metaMap[htmlName] = { title, date };
    }
  }
  return metaMap;
}

const metaMap = buildMetaMap();

let files = {
  "posts" : [], 
  "portal" : [],
  "projects" : [],
  "side-ventures" : [],
  "tags" : []
};

let completed = 0;

for (let i = 0; i < dirs.length; i++) {
  const dir = dirs[i];
  fs.readdir(dist + dir, (err, files_list) => {
    if (err) {
      console.warn(`Warning: ${dist + dir} not found`);
      files[dir] = [];
    } else {
      for(let j = 0; j < files_list.length; j++) {
        const f = files_list[j];
        if (f.endsWith('.html') && f != dir + ".html" && !f.startsWith('_')) {
          if (dir === "tags") {
            files[dir].push(f);
          } else {
            const meta = metaMap[f] || {};
            const title = meta.title || f.replace('.html', '').replace(/_/g, ' ');
            const date = meta.date || '';
            files[dir].push({ file: f, title, date });
          }
        }
      }
      if (dir !== "tags") {
        files[dir].sort((a, b) => {
          const da = a.date || '';
          const db = b.date || '';
          if (da && db && da !== db) return db.localeCompare(da);
          if (da && !db) return -1;
          if (!da && db) return 1;
          return a.title.localeCompare(b.title);
        });
      } else {
        files[dir].sort();
      }
    }
    
    completed++;
    
    if (completed === dirs.length) {
      for (let k = 0; k < dirs.length; k++) {
        // For tags, append .html to the slug to form the link
        const html = pug.renderFile(
          pugPath + dirs[k] + '/' + dirs[k] + ".pug", 
          { list: files[dirs[k]] }
        );
        
        fs.mkdirSync(dist + dirs[k], { recursive: true });
        fs.writeFileSync(dist + dirs[k] + '/' + dirs[k] + ".html", html);
      }
    }
  });
}

const generateSitemap = () => {
  const dirs = ['posts', 'projects', 'side-ventures', 'portal', 'tags'];
  
  let urls = [
    { loc: '/', lastmod: new Date().toISOString().split('T')[0], priority: '1.0' }
  ];
  
  dirs.forEach(dir => {
    urls.push({
      loc: `/${dir}/${dir}.html`,
      lastmod: new Date().toISOString().split('T')[0],
      priority: '0.8'
    });
  });
  
  dirs.forEach(dir => {
    const dirPath = `public/${dir}`;
    if (fs.existsSync(dirPath)) {
      fs.readdirSync(dirPath)
        .filter(f => f.endsWith('.html') && f !== `${dir}.html` && !f.startsWith('_'))
        .forEach(file => {
          urls.push({
            loc: `/${dir}/${file}`,
            lastmod: new Date().toISOString().split('T')[0],
            priority: '0.7'
          });
        });
    }
  });
  
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url>
    <loc>${siteUrl}${url.loc}</loc>
    <lastmod>${url.lastmod}</lastmod>
    <priority>${url.priority}</priority>
  </url>`).join('\n')}
</urlset>`;
  
  fs.writeFileSync('public/sitemap.xml', sitemap);
};

generateSitemap();
