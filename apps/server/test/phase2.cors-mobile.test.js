// CORS da app móvel (WebView do Capacitor). Configuração explícita; nunca aberto a todos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { loadConfig } from '../src/config.js';
import { createMemoryRepository } from '../src/repositories/memoryRepository.js';

let createApp;
let skip = false;
try {
  ({ createApp } = await import('../src/app.js'));
} catch (error) {
  skip = `Express/helmet não instalados (${error.code ?? error.message}). Correr "npm install".`;
}

const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db' };

test('config: CORS_MOBILE_ORIGINS vazio por omissão (também em desenvolvimento) e acrescenta-se às origens do dashboard', () => {
  assert.deepEqual(loadConfig({ ...base }).corsOrigins, ['http://localhost:4200', 'http://localhost:8100']);
  assert.deepEqual(loadConfig({ ...base, NODE_ENV: 'production' }).corsOrigins, []);
  assert.deepEqual(loadConfig({ ...base, CORS_MOBILE_ORIGINS: 'https://localhost' }).corsOrigins, ['http://localhost:4200', 'http://localhost:8100', 'https://localhost']);
  assert.deepEqual(
    loadConfig({ ...base, NODE_ENV: 'production', CORS_ORIGINS: 'https://painel.exemplo.pt', CORS_MOBILE_ORIGINS: 'https://localhost, http://localhost' }).corsOrigins,
    ['https://painel.exemplo.pt', 'https://localhost', 'http://localhost'],
  );
  // sem duplicados
  assert.deepEqual(loadConfig({ ...base, CORS_ORIGINS: 'https://localhost', CORS_MOBILE_ORIGINS: 'https://localhost' }).corsOrigins, ['https://localhost']);
});

test('config: "*", caminhos, barra final e esquemas não-http são rejeitados em CORS_MOBILE_ORIGINS', () => {
  for (const bad of ['*', 'https://localhost/', 'https://localhost/app', 'capacitor://localhost', 'localhost', 'https://localhost,*']) {
    assert.throws(() => loadConfig({ ...base, CORS_MOBILE_ORIGINS: bad }), /CORS_MOBILE_ORIGINS/, bad);
  }
});

test('HTTP: origem do Capacitor permitida só quando configurada; as outras (incluindo o esquema oposto) são negadas', { skip }, async () => {
  const config = loadConfig({ ...base, CORS_MOBILE_ORIGINS: 'https://localhost' });
  const app = createApp({ repo: createMemoryRepository(), config: { maxBodyKb: 4, storeRawEvent: false, corsOrigins: config.corsOrigins } });
  const server = createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const ok = await fetch(`${url}/health`, { headers: { origin: 'https://localhost' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://localhost');
    for (const origin of ['http://localhost', 'http://localhost:1234', 'https://localhost.evil.example', 'https://evil.example', 'capacitor://localhost', 'null']) {
      const res = await fetch(`${url}/health`, { headers: { origin } });
      assert.equal(res.headers.get('access-control-allow-origin'), null, origin);
    }
    const pre = await fetch(`${url}/api/v1/print-jobs`, { method: 'OPTIONS', headers: { origin: 'https://localhost', 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' } });
    assert.equal(pre.status, 204);
    const preBad = await fetch(`${url}/api/v1/print-jobs`, { method: 'OPTIONS', headers: { origin: 'http://localhost', 'access-control-request-method': 'GET' } });
    assert.equal(preBad.status, 403);
    // nunca "*"
    assert.notEqual(ok.headers.get('access-control-allow-origin'), '*');
  } finally {
    await new Promise((r) => server.close(r));
  }
});
