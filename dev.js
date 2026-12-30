import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const children = new Set();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill();
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

function start(name, cwd, args) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit' });
  children.add(child);
  child.on('error', (error) => {
    console.error(`No se pudo iniciar ${name}: ${error.message}`);
    stop(1);
  });
  child.on('exit', (code) => {
    children.delete(child);
    if (!stopping && code) console.error(`${name} terminó con código ${code}.`);
    stop(code ?? 1);
  });
}

async function ready(url, check) {
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(1500), redirect: 'manual' });
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false;
    throw new Error(`No se pudo consultar ${url}. Comprueba que el servicio esté disponible.`);
  }
  if (!response.ok || !await check(response)) {
    throw new Error(`Respuesta inesperada en ${url} (HTTP ${response.status}). Revisa el puerto y la conexión a MariaDB.`);
  }
  return true;
}

async function ensure(name, cwd, args, url, check) {
  if (await ready(url, check)) {
    console.log(`${name} ya está en marcha.`);
    return;
  }
  if (stopping) return;
  start(name, cwd, args);
  const deadline = Date.now() + 15000;
  while (!stopping && Date.now() < deadline) {
    await delay(250);
    if (await ready(url, check)) return;
  }
  if (!stopping) throw new Error(`${name} no respondió en ${url}. Revisa su configuración.`);
}

try {
  const vite = 'node_modules/vite/bin/vite.js';
  await ensure('La API', root + 'backend', ['src/server.js'], 'http://127.0.0.1:4000/api/health',
    async (response) => (await response.json()).ok === true);
  await ensure('El panel', root + 'dashboard', [vite], 'http://localhost:5175/panel-anuncios/',
    async (response) => (await response.text()).includes('Panel de anuncios | Merz Publicidad'));
  const web = 'http://localhost:5173/';
  const webRunning = process.argv.length === 2 && await ready(web, async (response) => {
    const html = await response.text();
    return html.includes('/@vite/client') && html.includes('<title>Merz Publicidad');
  }).catch(() => false);
  if (webRunning) console.log(`La web ya está en marcha en ${web}`);
  else if (!stopping) start('La web', root, [vite, ...process.argv.slice(2)]);
} catch (error) {
  console.error(error.message);
  stop(1);
}
