import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AGENT_ROOT } from './config.js';
import { MAPPING_STATUS } from './eventMapping.js';
import { normalizeEvent } from './normalize.js';
import { formatValidationTable, validateMapping } from './validateMapping.js';

function reportDir() {
  const preferred = process.env.AGENT_REPORT_DIR?.trim() || join(AGENT_ROOT, '..', '..', 'docs', 'private');
  try {
    mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = join(AGENT_ROOT, 'reports');
    mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function contextOf(read) {
  return { computerName: read.computerName, currentUser: read.currentUser, printers: read.printers };
}

function printVerdict(validation) {
  if (validation.noSample) {
    console.log('\nSem eventos 307 na janela pedida: não há como validar o mapeamento.');
    console.log('Imprima uma página de teste e repita (ou aumente --hours).');
    return;
  }
  console.log(`\nMapeamento (${MAPPING_STATUS}) - autovalidação sobre ${validation.sampleSize} evento(s):\n`);
  console.log(formatValidationTable(validation));
  if (!validation.propertyCountAsExpected) {
    console.log(`\nAviso: número de propriedades por evento = ${validation.propertyCounts.join(', ')} (esperado 8).`);
  }
  console.log(validation.blocking
    ? `\nRESULTADO: SUSPEITO. O agente RECUSARIA enviar.\n - ${validation.blockingReasons.join('\n - ')}`
    : '\nRESULTADO: OK. Os campos obrigatórios batem certo com os dados do computador.');
}

/** npm run agent:inspect: só leitura. Mostra tudo e grava um relatório JSON (docs/private/, fora do Git). */
export async function runInspect({ reader, config, hours, max }) {
  const read = await reader.read({ afterRecordId: 0, sinceHours: hours, maxEvents: max });
  if (!read.ok) {
    console.error(`Falha ao ler o registo: ${read.error}`);
    console.error('Execute "npm run agent:check-log" para ver se o registo está ativo.');
    return 1;
  }
  console.log(`Computador: ${read.computerName} | Windows: ${read.osCaption ?? read.osVersion} | PowerShell ${read.psVersion}`);
  console.log(`Utilizador atual: ${read.currentDomain}\\${read.currentUser}`);
  console.log(`Impressoras instaladas (${read.printers.length}): ${read.printers.join(' | ') || '(nenhuma / indisponível)'}`);
  console.log(`Eventos 307 encontrados (últimas ${hours} h, máx. ${max}): ${read.events.length}`);

  for (const e of read.events) {
    console.log(`\n--- RecordId ${e.recordId} | ${e.timeCreated} ---`);
    console.log(`Mensagem: ${e.message ?? '(sem texto)'}`);
    for (const p of e.properties) console.log(`  [${p.index}] (${p.type ?? 'nulo'}) ${JSON.stringify(p.value)}`);
  }

  const validation = validateMapping(read.events, contextOf(read));
  printVerdict(validation);

  const file = join(reportDir(), `inspect-${config.hostname}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(
    file,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        mappingStatus: MAPPING_STATUS,
        computer: { name: read.computerName, os: read.osCaption ?? read.osVersion, osVersion: read.osVersion, powershell: read.psVersion },
        currentUser: `${read.currentDomain}\\${read.currentUser}`,
        printers: read.printers,
        validation,
        events: read.events,
      },
      null,
      2,
    ),
    'utf8',
  );
  console.log(`\nRelatório gravado em: ${file}`);
  console.log('Contém nomes de documentos e utilizadores reais: NÃO o ponha no Git (a pasta docs/private está ignorada).');
  return 0;
}

/** npm run agent:dry-run: lê e normaliza SEM enviar. Código de saída 2 se o mapeamento for suspeito. */
export async function runDryRun({ reader, config, hours, max }) {
  const read = await reader.read({ afterRecordId: 0, sinceHours: hours, maxEvents: max });
  if (!read.ok) {
    console.error(`Falha ao ler o registo: ${read.error}`);
    return 1;
  }
  const validation = validateMapping(read.events, contextOf(read));
  printVerdict(validation);

  console.log(`\nEventos normalizados (${read.events.length}) - NADA foi enviado:\n`);
  for (const raw of read.events) {
    const n = normalizeEvent(raw, { hostname: config.hostname });
    console.log(n.ok ? JSON.stringify(n.event, null, 2) : `RecordId ${raw.recordId}: seria rejeitado localmente (${n.reason})`);
  }
  return validation.blocking ? 2 : 0;
}
