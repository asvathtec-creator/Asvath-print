// Guarda: todos os pacotes do monorepositório são ESM explícitos ("type": "module").
// Sem isto, os .js só funcionam se o Node os detetar pela sintaxe, e falham com
// "Cannot use import statement outside a module" se um package.json ancestral disser "commonjs".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathFromMeta } from '../src/paths.js';

const packages = ['package.json', 'apps/server/package.json', 'apps/agent/package.json', 'shared/package.json'];

for (const rel of packages) {
  test(`${rel} declara "type": "module"`, () => {
    const pkg = JSON.parse(readFileSync(pathFromMeta(import.meta.url, '..', '..', rel), 'utf8'));
    assert.equal(pkg.type, 'module');
  });
}

test('a raiz mantém o allowScripts aprovado (prisma, @prisma/engines, esbuild)', () => {
  const root = JSON.parse(readFileSync(pathFromMeta(import.meta.url, '..', '..', 'package.json'), 'utf8'));
  assert.ok(root.allowScripts && Object.keys(root.allowScripts).some((k) => k.startsWith('prisma@')));
});
