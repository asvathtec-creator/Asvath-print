import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkRelease } from './check-android-release.mjs';
import { buildDevConfig } from './set-dev-api.mjs';
import { checkDevConfig } from './ensure-dev-config.mjs';

function fixture({ web = { apiUrl: 'https://api.asvath.exemplo.ao/api/v1' }, cap = { server: { androidScheme: 'https' }, android: { allowMixedContent: false } }, manifest = '<manifest><application android:label="x"/></manifest>' } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'asv-rel-'));
  const w = (rel, content) => { const f = path.join(root, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, content); };
  w('dist/mobile/browser/config.json', JSON.stringify(web));
  w('android/app/src/main/assets/capacitor.config.json', JSON.stringify(cap));
  w('android/app/src/main/AndroidManifest.xml', manifest);
  return root;
}

test('release: pacote de produção limpo => sem problemas', () => {
  const root = fixture();
  try { assert.deepEqual(checkRelease(root), []); } finally { rmSync(root, { recursive: true }); }
});

test('release: apanha HTTP, localhost, marcador de exemplo, cleartext, esquema http, server.url, mixed content e manifest inseguro', () => {
  const cases = [
    [{ web: { apiUrl: 'http://192.168.1.50:3000/api/v1' } }, /HTTPS/],
    [{ web: { apiUrl: 'https://localhost/api/v1' } }, /exemplo\/local/],
    [{ web: { apiUrl: 'https://API-DE-PRODUCAO.invalid/api/v1' } }, /exemplo\/local/],
    [{ web: { apiUrl: 'https://api.asvath.exemplo.ao/api/v1', allowInsecureHttp: true } }, /allowInsecureHttp/],
    [{ cap: { server: { androidScheme: 'http', cleartext: true } } }, /cleartext/],
    [{ cap: { server: { androidScheme: 'http' } } }, /androidScheme/],
    [{ cap: { server: { androidScheme: 'https', url: 'http://10.0.0.5:8100' } } }, /server\.url/],
    [{ cap: { server: { androidScheme: 'https' }, android: { allowMixedContent: true } } }, /allowMixedContent/],
    [{ manifest: '<application android:usesCleartextTraffic="true"/>' }, /usesCleartextTraffic/],
    [{ manifest: '<application android:debuggable="true"/>' }, /debuggable/],
  ];
  for (const [over, re] of cases) {
    const root = fixture(over);
    try {
      const problems = checkRelease(root);
      assert.ok(problems.some((p) => re.test(p)), `esperava ${re} em ${JSON.stringify(problems)}`);
    } finally { rmSync(root, { recursive: true }); }
  }
});

test('release: ficheiros em falta são reportados (não passa em silêncio)', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'asv-rel-'));
  try { assert.equal(checkRelease(root).length, 3); } finally { rmSync(root, { recursive: true }); }
});

test('mobile:config: aceita IP de rede local, recusa localhost, IP público e lixo', () => {
  assert.deepEqual(buildDevConfig('192.168.1.50'), { apiUrl: 'http://192.168.1.50:3000/api/v1', allowInsecureHttp: true });
  assert.equal(buildDevConfig('10.0.0.7', '3001').apiUrl, 'http://10.0.0.7:3001/api/v1');
  for (const bad of [undefined, 'localhost', '127.0.0.1', '8.8.8.8', 'abc', '192.168.1.50/x']) assert.throws(() => buildDevConfig(bad), undefined, String(bad));
  assert.throws(() => buildDevConfig('192.168.1.50', '99999'), /Porta/);
});

test('ensure-dev-config: falha se faltar o ficheiro ou se ainda tiver o IP de exemplo', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'asv-dev-'));
  try {
    const f = path.join(root, 'config.json');
    assert.match(checkDevConfig(f), /Falta/);
    writeFileSync(f, JSON.stringify({ apiUrl: 'http://IP-DO-COMPUTADOR:3000/api/v1' }));
    assert.match(checkDevConfig(f), /IP de exemplo/);
    writeFileSync(f, JSON.stringify({ apiUrl: 'http://192.168.1.50:3000/api/v1', allowInsecureHttp: true }));
    assert.equal(checkDevConfig(f), null);
  } finally { rmSync(root, { recursive: true }); }
});
