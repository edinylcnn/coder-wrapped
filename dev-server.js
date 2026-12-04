// Local dev server: serves /public and routes /api/* to the same handlers Vercel runs.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(root, 'public');
const port = Number(process.env.PORT || 3000);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};

http
  .createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    try {
      // Mirror the vercel.json rewrite for share links.
      // /u/<login> → /api/share?u=<login>, /b/<code> → /api/share?b=<code>
      const m = /^\/(u|b)\/([^/]+)\/?$/.exec(pathname);
      if (m) {
        const qs = new URLSearchParams(new URL(req.url, 'http://x').search);
        qs.set(m[1], decodeURIComponent(m[2]));
        req.url = `/api/share?${qs}`;
      }
      const route = m ? '/api/share' : pathname;
      if (route.startsWith('/api/')) {
        const file = path.join(root, `${route.replace(/\/$/, '')}.js`);
        if (!file.startsWith(path.join(root, 'api'))) throw Object.assign(new Error(), { code: 'ENOENT' });
        await fs.access(file);
        const mod = await import(pathToFileURL(file).href);
        return await mod.default(req, res);
      }
      let file = path.join(pub, pathname === '/' ? 'index.html' : pathname);
      if (!file.startsWith(pub)) file = path.join(pub, 'index.html');
      const body = await fs.readFile(file).catch(() => fs.readFile(path.join(pub, 'index.html')));
      res.setHeader('Content-Type', TYPES[path.extname(file)] || 'text/html; charset=utf-8');
      res.end(body);
    } catch (e) {
      if (e.code !== 'ENOENT') console.error(e);
      res.statusCode = e.code === 'ENOENT' ? 404 : 500;
      res.end(res.statusCode === 404 ? 'Not found' : 'Server error');
    }
  })
  .listen(port, () => console.log(`GitHub Wrapped running at http://localhost:${port}`));
