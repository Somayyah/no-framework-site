import { watch } from "fs";
import { join, extname } from "path";

const PORT = 8000;
const PUBLIC = "public";
const SRC = "src";
const CONTENT = process.env.HOME + "/content";

const LIVERELOAD = `<script>(()=>{new EventSource('/__reload').onmessage=()=>location.reload()})()</script>`;

const clients = new Set();

function notify() {
  for (const c of clients) c.write("data: x\n\n");
}

async function sh(cmd) {
  const p = Bun.spawn(["sh", "-c", cmd]);
  await p.exited;
  if (p.exitCode !== 0) {
    const err = await new Response(p.stderr).text();
    if (err.trim()) console.error(err.trim());
  }
}

async function buildSCSS() {
  console.log("  SCSS...");
  await sh(`bun x sass ${SRC}/sass/main.scss ${PUBLIC}/css/main.css --no-source-map`);
  await sh(`bun x sass ${SRC}/sass/deadbeef-fonts.scss ${PUBLIC}/css/deadbeef-fonts.css --no-source-map`);
}

async function buildConfig() {
  console.log("  config...");
  await sh(`bun build/build-themes.js`);
  await sh(`bun build/build-site-config.js ${CONTENT}`);
}

async function buildPug(file) {
  const out = file === "index.pug" || file === "404.pug" ? PUBLIC : PUBLIC + "/" + file.replace(".pug", ".html").split("/").slice(0, -1).join("/");
  await sh(`bun x pug-cli ${SRC}/${file} --pretty --out ${out}`);
}

async function buildAllPug() {
  await buildPug("index.pug");
  await buildPug("404.pug");
}

let building = false;

async function rebuild(what) {
  if (building) return;
  building = true;
  console.log(`\n[${new Date().toLocaleTimeString()}] ${what}`);
  try {
    await what();
    notify();
  } catch (e) { console.error(e.message); }
  building = false;
}

// ── Server ──
Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/__reload") {
      let ctrl;
      const body = new ReadableStream({
        start(c) { ctrl = c; clients.add(ctrl); },
        cancel() { clients.delete(ctrl); }
      });
      return new Response(body, {
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" }
      });
    }

    let fp = url.pathname === "/" ? "/index.html" : url.pathname;
    // Don't traverse up
    if (fp.includes("..")) return new Response("nope", { status: 403 });
    const full = join(PUBLIC, fp);
    const file = Bun.file(full);
    if (await file.exists()) {
      let content = await file.text();
      if (fp.endsWith(".html")) {
        content = content.replace("</body>", LIVERELOAD + "</body>");
      }
      const ct = ({".html":"text/html",".css":"text/css",".js":"text/javascript",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".gif":"image/gif",".webp":"image/webp",".woff2":"font/woff2",".xml":"application/xml"})[extname(fp)] || "text/plain";
      return new Response(content, { headers: { "Content-Type": ct } });
    }
    return new Response("404", { status: 404 });
  }
});

console.log(`━━━ Dev server: http://localhost:${PORT} ━━━`);

// ── Initial build ──
console.log("Building...");
await buildConfig();
await buildSCSS();
await buildAllPug();
console.log("Ready. Watching for changes...\n");

// ── Watchers ──
watch(SRC + "/sass", { recursive: true }, (_, f) => {
  if (f.endsWith(".scss")) rebuild(() => buildSCSS());
});

watch(SRC, (_, f) => {
  if (!f) return;
  if (f.endsWith(".pug")) {
    rebuild(async () => {
      await buildPug(f);
      // If a layout or include changed, rebuild all pages
      if (f.includes("layout") || f.includes("includes/")) await buildAllPug();
    });
  }
  if (f === "site.yaml" || f === "themes.yaml") {
    rebuild(async () => { await buildConfig(); await buildSCSS(); await buildAllPug(); });
  }
});
