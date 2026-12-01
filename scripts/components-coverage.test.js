// Regras sobre os COMPONENTES Angular (web e app móvel), executadas por "npm test" na raiz (Node, sem Angular):
//  1) todo o componente tem de estar na lista do respetivo components-init.spec.ts (teste "nenhum campo chega undefined");
//  2) nenhum componente importa uma constante em MAIÚSCULAS (ROLE_LABEL, DASH, ICONS, ...): usar uma função.
//     Motivo: no Vitest do Windows, campos de componentes inicializados a partir de constantes importadas chegavam undefined ao template.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Tokens de injeção (passam por inject(), não são dados lidos por campos): permitidos.
const ALLOWED_TOKENS = new Set(['MAT_DIALOG_DATA', 'SESSION_STORE', 'LOCALE_ID']);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPS = [
  { name: 'web', src: path.join(root, 'apps', 'web', 'src', 'app') },
  { name: 'mobile', src: path.join(root, 'apps', 'mobile', 'src', 'app') },
];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
const componentFiles = (src) => walk(src).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && /@Component\(/.test(readFileSync(f, 'utf8')));

/** Classes decoradas com @Component num ficheiro (nome da classe exportada logo a seguir ao decorador). */
export function componentClasses(text) {
  const out = [];
  const re = /@Component\(\{[\s\S]*?\n\}\)\s*\n?export class (\w+)|@Component\(\{[^\n]*\}\)\s*export class (\w+)/g;
  for (let m; (m = re.exec(text)); ) out.push(m[1] ?? m[2]);
  return out;
}

for (const app of APPS) {
  test(`${app.name}: todos os componentes estão na lista do components-init.spec.ts`, () => {
    const spec = readFileSync(path.join(app.src, 'components-init.spec.ts'), 'utf8');
    const listed = new Set([...spec.matchAll(/\['(\w+)',\s*\w+\]/g)].map((m) => m[1]));
    const found = componentFiles(app.src).flatMap((f) => componentClasses(readFileSync(f, 'utf8')).map((c) => ({ c, f: path.relative(root, f) })));
    assert.ok(found.length >= 10, `só encontrei ${found.length} componentes: a deteção parece partida`);
    const missing = found.filter(({ c }) => !listed.has(c));
    assert.deepEqual(missing, [], `Componentes fora de components-init.spec.ts: ${missing.map((m) => `${m.c} (${m.f})`).join(', ')}`);
    const stale = [...listed].filter((n) => !found.some(({ c }) => c === n));
    assert.deepEqual(stale, [], `Nomes na lista que já não existem: ${stale.join(', ')}`);
  });

  test(`${app.name}: nenhum componente importa constantes em MAIÚSCULAS (usar funções)`, () => {
    const offenders = [];
    for (const f of componentFiles(app.src)) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/^import\s*\{([^}]*)\}\s*from\s*'[^']+';?$/gm)) {
        for (const spec of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
          const local = spec.split(/\s+as\s+/).pop();
          if (/^[A-Z][A-Z0-9_]+$/.test(local) && !ALLOWED_TOKENS.has(local)) offenders.push(`${path.relative(root, f)}: ${local}`);
        }
      }
    }
    assert.deepEqual(offenders, [], `Constantes importadas em componentes: ${offenders.join('; ')}`);
  });
}

test('a deteção apanha o defeito: um componente com "ROLE_LABEL" importado é recusado', () => {
  const bad = "import { ROLE_LABEL, formatDateTime } from '../core/format';\n@Component({ selector: 'x', template: '' })\nexport class X {}";
  const names = [...bad.matchAll(/^import\s*\{([^}]*)\}\s*from\s*'[^']+';?$/gm)].flatMap((m) => m[1].split(',').map((s) => s.trim()));
  assert.ok(names.some((n) => /^[A-Z][A-Z0-9_]+$/.test(n)));
  assert.deepEqual(componentClasses(bad), ['X']);
});
