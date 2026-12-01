// CSV (relatório de impressões) de ponta a ponta: BOM UTF-8, ";" como separador, CRLF, acentos, aspas, quebras de linha
// e neutralização de texto que o Excel executaria como fórmula. O teste manual no Excel está no guia do utilizador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createMemoryRepository } from '../src/repositories/memoryRepository.js';
import { createUser } from '../src/services/userService.js';
import { toCsv } from '../src/lib/csv.js';
import { buildReport, reportToCsv } from '../src/services/reportService.js';
import { generateDemoData } from '../src/seed/demoData.js';

let createApp;
let skip = false;
try {
  ({ createApp } = await import('../src/app.js'));
} catch (error) {
  skip = `Express/helmet não instalados (${error.code ?? error.message}). Correr "npm install".`;
}

const PW = 'palavra-passe-longa';
const FAST = { hashParams: { N: 1024, r: 8, p: 1 } };
const base = { hostname: 'PC-01', printerName: 'Epson', windowsUser: 'ana', pages: 2, printedAt: new Date('2026-11-10T10:00:00Z') };
const DOCS = [
  '=Teste de fórmula', '+SOMA(1;2)', '-2+3', '@cmd', '\tcom tab', 'Relatório "final"; versão 2', 'Linha 1\nLinha 2 — ação', 'Planta; escala 1:50', 'Café à pressão',
];

async function repoWithDocs() {
  const repo = createMemoryRepository();
  await createUser(repo, { email: 'viewer@asvath.pt', name: 'Leitor', role: 'VIEWER', password: PW }, FAST);
  DOCS.forEach((documentName, i) => repo._seedJob({ ...base, documentName, printedAt: new Date(base.printedAt.getTime() + i * 60_000) }));
  return repo;
}

function parseCsv(text) {
  // Leitor mínimo de CSV com ";" e aspas (o suficiente para validar as células). Devolve linhas de células.
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ';') { row.push(cell); cell = ''; }
    else if (c === '\r' && text[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i += 1; }
    else cell += c;
  }
  return rows;
}

test('CSV: BOM, ";", CRLF, acentos e aspas; células que parecem fórmula saem como texto (apóstrofo à frente)', async () => {
  const repo = await repoWithDocs();
  const csv = reportToCsv(buildReport({ rows: await repo.jobRows({}, 1000), groupBy: 'none', tz: 'Africa/Luanda' }));
  assert.ok(csv.startsWith('\uFEFF'), 'BOM UTF-8');
  assert.ok(csv.endsWith('\r\n'));
  assert.ok(!/(?<!\r)\n(?!")/.test(csv.replace(/"[^"]*"/g, '')), 'só CRLF fora de células entre aspas');
  const rows = parseCsv(csv.slice(1));
  const header = rows[0];
  const docCol = header.indexOf('Documento');
  assert.ok(docCol >= 0, `cabeçalho com "Documento": ${header.join('|')}`);
  const docs = rows.slice(1).map((r) => r[docCol]);
  assert.ok(docs.includes("'=Teste de fórmula"), '"=Teste de fórmula" sai como texto');
  assert.ok(docs.includes("'+SOMA(1;2)"));
  assert.ok(docs.includes("'-2+3"));
  assert.ok(docs.includes("'@cmd"));
  assert.ok(docs.includes("'\tcom tab"));
  assert.ok(docs.includes('Relatório "final"; versão 2'), 'aspas e ponto e vírgula preservados');
  assert.ok(docs.includes('Linha 1\nLinha 2 — ação'), 'quebra de linha dentro da célula');
  assert.ok(docs.includes('Planta; escala 1:50'));
  assert.ok(docs.includes('Café à pressão'), 'acentos');
  // nenhuma célula de documento começa por um caractere de fórmula
  for (const d of docs) assert.ok(!/^[=+\-@\t\r]/.test(d), `célula perigosa: ${JSON.stringify(d)}`);
  // todas as linhas têm o mesmo número de colunas que o cabeçalho
  for (const r of rows.slice(1)) assert.equal(r.length, header.length);
});

test('CSV: a codificação UTF-8 dos acentos está correta nos bytes (Excel em português)', () => {
  const csv = toCsv(['Documento'], [['Café à pressão — ação']]);
  const bytes = Buffer.from(csv, 'utf8');
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.equal(bytes.toString('utf8').slice(1), 'Documento\r\nCafé à pressão — ação\r\n');
});

test('seed de demonstração: o documento "Teste de fórmula" existe, e o CSV mantém-no legível sem o executar', async () => {
  const { jobs } = generateDemoData({ now: new Date('2026-11-29T12:00:00Z'), daysBack: 45 });
  const formulaDoc = jobs.find((j) => /=Teste de fórmula/.test(j.documentName));
  assert.ok(formulaDoc, 'o seed inclui o documento de teste de fórmula');
  // O seed prefixa-o com "DEMO - ", logo a célula não COMEÇA por "=": o Excel mostra-a como texto (e a neutralização nem é precisa).
  assert.match(formulaDoc.documentName, /^DEMO - =Teste de fórmula$/);
  const csv = toCsv(['Documento'], [[formulaDoc.documentName]]);
  assert.ok(csv.includes('DEMO - =Teste de fórmula'));
});

test('HTTP: GET /reports/print-jobs?format=csv entrega o CSV neutralizado a um VIEWER (UTF-8 com BOM)', { skip }, async () => {
  const repo = await repoWithDocs();
  const app = createApp({ repo, config: { maxBodyKb: 4, storeRawEvent: false, corsOrigins: [] } });
  const server = createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/api/v1`;
  try {
    const login = await (await fetch(`${url}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'viewer@asvath.pt', password: PW }) })).json();
    const res = await fetch(`${url}/reports/print-jobs?groupBy=none&format=csv`, { headers: { authorization: `Bearer ${login.token}` } });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/csv; charset=utf-8/);
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
    const text = bytes.toString('utf8');
    assert.ok(text.includes("'=Teste de fórmula"));
    assert.ok(text.includes('Café à pressão'));
    assert.ok(!/;=Teste|^=Teste|\r\n=Teste/m.test(text), 'nenhuma célula começa por "="');
  } finally { await new Promise((r) => server.close(r)); }
});
