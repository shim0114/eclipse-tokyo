// Rebuild on each page load. Only the built game is accessible over HTTP.
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
const port = Number(process.env.PORT || 5173);
const host = '127.0.0.1';
async function build() {
  await run(process.execPath, ['build.mjs', 'game']);
  return readFile('dist/index.html');
}

let pending;
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' || !['/', '/index.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404).end();
    return;
  }

  try {
    pending ??= build().finally(() => { pending = undefined; });
    const html = await pending;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
  } catch (error) {
    console.error(error.stderr || error.message);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      .end('Build failed. Check the terminal, fix the source and refresh this page.');
  }
});
server.listen(port, host, () => {
  console.log(`Open http://${host}:${server.address().port}/ and refresh after saving changes.`);
});
