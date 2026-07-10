const fs = require("fs");
const pug = require('pug');
const path = require('path');
const matter = require('gray-matter');
const pugPath = "src/html/content/";
const dist = "public/";
const contentDir = process.argv[2] || "/tmp/content-repo";
const dirs = ["posts", "portal", "projects", "side-ventures", "tags"];

// Build a map of filename -> date from MD frontmatter
function buildDateMap() {
  const dateMap = {};
  for (const cat of ["posts", "portal", "projects", "side-ventures"]) {
    const catDir = path.join(contentDir, cat);
    if (!fs.existsSync(catDir)) continue;
    const mdFiles = fs.readdirSync(catDir).filter(f => f.endsWith('.md') && !f.startsWith('_'));
    for (const f of mdFiles) {
      const raw = fs.readFileSync(path.join(catDir, f), 'utf8');
      const { data: fm } = matter(raw);
      const htmlName = path.basename(f, '.md') + '.html';
      const date = fm.date ? new Date(fm.date).toISOString().split('T')[0] : '';
      dateMap[htmlName] = date;
    }
  }
  return dateMap;
}

const dateMap = buildDateMap();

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
        if (files_list[j].endsWith('.html') && files_list[j] != dir + ".html" && !files_list[j].startsWith('_')) {
          files[dir].push(files_list[j]);
        }
      }
      // Sort by date descending (newest first), then alphabetically for same-date
      files[dir].sort((a, b) => {
        const da = dateMap[a] || '';
        const db = dateMap[b] || '';
        if (da && db && da !== db) return db.localeCompare(da);
        if (da && !db) return -1;
        if (!da && db) return 1;
        return a.localeCompare(b);
      });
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
  const siteUrl = 'https://cautious-decision2342325.surge.sh';  // Change this to your domain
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
        .filter(f => f.endsWith('.html') && f !== `${dir}.html`)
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
