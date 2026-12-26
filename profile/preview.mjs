import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

const PORT = 4173;
const CARDS_DIR = path.resolve('profile/cards');

function renderColumn(mode) {
  const img = (name, w) => `<img src="/cards/${name}-${mode}.svg" style="width:${w};display:inline-block;vertical-align:top;margin:4px 0" alt="${name}"/>`;
  return `
    <div class="col ${mode}">
      <div class="label">${mode.toUpperCase()} MODE (GitHub README width: 896px)</div>
      <div class="readme">
        ${img('header', '100%')}
        ${img('about', '100%')}
        ${img('stack', '100%')}
        <div class="row">${img('stats', '49.2%')}${img('languages', '49.2%')}</div>
        ${img('streak', '100%')}
        ${img('projects-heading', '100%')}
        <div class="row">${img('project-0', '49.2%')}${img('project-1', '49.2%')}</div>
        <div class="row">${img('project-2', '49.2%')}${img('project-3', '49.2%')}</div>
        <div class="row">${img('link-0', '23.8%')}${img('link-1', '23.8%')}${img('link-2', '23.8%')}${img('link-3', '23.8%')}</div>
        ${img('footer', '100%')}
      </div>
    </div>
  `;
}

const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #111; color: #eee; }
    header { position: sticky; top: 0; z-index: 10; background: #1c1c1e; padding: 12px 24px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid #333; }
    button { background: #2c2c2e; color: #fff; border: 1px solid #444; padding: 6px 14px; border-radius: 6px; cursor: pointer; font-weight: 600; }
    button.active { background: #E1141A; border-color: #E1141A; }
    main { display: flex; flex-wrap: wrap; justify-content: center; gap: 32px; padding: 24px; }
    .col { width: 928px; max-width: 100%; border-radius: 12px; padding: 16px; }
    .col.light { background: #ffffff; color: #1f2328; border: 1px solid #d0d7de; }
    .col.dark { background: #0d1117; color: #e6edf3; border: 1px solid #30363d; }
    .label { font-size: 12px; font-weight: 700; opacity: 0.7; margin-bottom: 12px; letter-spacing: 0.05em; }
    .readme { width: 896px; max-width: 100%; margin: 0 auto; }
    .row { display: flex; justify-content: space-between; align-items: center; }
    body[data-view="light"] .col.dark { display: none; }
    body[data-view="dark"] .col.light { display: none; }
  </style>
</head>
<body data-view="both">
  <header>
    <strong>Profile Cards Preview</strong>
    <button class="active" onclick="setView('both', this)">Both</button>
    <button onclick="setView('light', this)">Light</button>
    <button onclick="setView('dark', this)">Dark</button>
  </header>
  <main>
    ${renderColumn('light')}
    ${renderColumn('dark')}
  </main>
  <script>
    function setView(v, btn) {
      document.body.dataset.view = v;
      document.querySelectorAll('header button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HTML);
    return;
  }
  if (req.url?.startsWith('/cards/')) {
    const file = path.basename(req.url.split('?')[0]);
    try {
      const data = await fs.readFile(path.join(CARDS_DIR, file));
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Preview running at http://localhost:${PORT}`);
});
