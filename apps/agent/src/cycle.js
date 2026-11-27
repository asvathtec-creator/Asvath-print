import { normalizeEvent } from './normalize.js';
import { validateMapping } from './validateMapping.js';

const MAX_READ = 200;
const MAX_REJECTED_KEPT = 100;

/**
 * Um ciclo de leitura e envio. Regras de ouro:
 *  - o ponto de leitura (state.lastRecordId) só avança DEPOIS de o backend confirmar;
 *  - erros de rede/5xx: não avança (o backend é idempotente, repetir é seguro);
 *  - 4xx de validação: regista o evento como rejeitado e segue (sem ciclo infinito);
 *  - mapeamento suspeito: RECUSA enviar (não envia dados trocados).
 */
export async function runCycle({ reader, sender, state, saveState, config, logger }) {
  const summary = { status: 'idle', read: 0, created: 0, duplicate: 0, rejected: 0 };

  const commit = (recordId) => {
    if (recordId > state.lastRecordId) state.lastRecordId = recordId;
    state.initialized = true;
    saveState(state);
  };
  const reject = (recordId, reason) => {
    summary.rejected += 1;
    state.rejected.push({ recordId, reason, at: new Date().toISOString() });
    if (state.rejected.length > MAX_REJECTED_KEPT) state.rejected.splice(0, state.rejected.length - MAX_REJECTED_KEPT);
    logger.error('evento rejeitado (não será reenviado)', { recordId, reason });
  };

  // Primeira execução sem histórico pedido: apontar para o fim do registo e só enviar eventos novos.
  if (state.lastRecordId === 0 && config.backfillHours === 0) {
    const probe = await reader.read({ afterRecordId: 0, sinceHours: 0, maxEvents: 1 });
    if (!probe.ok) {
      logger.error('falha ao ler o registo de impressão', { error: probe.error });
      return { ...summary, status: 'read_error' };
    }
    state.initialized = true;
    state.lastRecordId = probe.logLatestRecordId ?? 0;
    saveState(state);
    logger.info('primeira execução: a monitorizar apenas eventos novos', { lastRecordId: state.lastRecordId });
    return { ...summary, status: 'initialized' };
  }

  const read = await reader.read({
    afterRecordId: state.lastRecordId,
    sinceHours: state.lastRecordId === 0 ? config.backfillHours : 0,
    maxEvents: MAX_READ,
  });
  if (!read.ok) {
    logger.error('falha ao ler o registo de impressão', { error: read.error });
    return { ...summary, status: 'read_error' };
  }

  // O registo foi limpo/reiniciado (o RecordId voltou atrás).
  if (state.lastRecordId > 0 && read.logLatestRecordId > 0 && read.logLatestRecordId < state.lastRecordId) {
    logger.warn('o registo de eventos parece ter sido limpo; a reiniciar o ponto de leitura', {
      lastRecordId: state.lastRecordId,
      logLatestRecordId: read.logLatestRecordId,
    });
    state.lastRecordId = 0;
    saveState(state);
    return { ...summary, status: 'log_reset' };
  }

  const events = read.events;
  summary.read = events.length;

  if (events.length === 0) {
    if (!state.initialized || state.lastRecordId === 0) {
      state.initialized = true;
      if (read.logLatestRecordId > state.lastRecordId) state.lastRecordId = read.logLatestRecordId;
      saveState(state);
    }
    return summary;
  }

  // Autovalidação do mapeamento antes de enviar seja o que for.
  const validation = validateMapping(events, {
    computerName: read.computerName,
    currentUser: read.currentUser,
    printers: read.printers,
  });
  if (validation.blocking) {
    logger.error('mapeamento do evento 307 NÃO VALIDADO: envio recusado', { motivos: validation.blockingReasons });
    logger.error('corra "npm run agent:inspect" e envie o relatório para ajustar src/eventMapping.js');
    return { ...summary, status: 'mapping_blocked' };
  }

  const items = events.map((raw) => ({
    recordId: raw.recordId,
    normalized: normalizeEvent(raw, { hostname: config.hostname, includeRaw: config.sendRawEvent }),
  }));

  for (let start = 0; start < items.length; start += config.batchSize) {
    const chunk = items.slice(start, start + config.batchSize);
    const lastId = chunk[chunk.length - 1].recordId;

    const sendable = [];
    for (const item of chunk) {
      if (item.normalized.ok) sendable.push(item);
      else reject(item.recordId, item.normalized.reason);
    }

    if (sendable.length === 0) {
      commit(lastId);
      continue;
    }

    const outcome = await sender.send(sendable.map((i) => i.normalized.event));

    if (outcome.outcome === 'ok') {
      outcome.results.forEach((result, i) => {
        if (result.status === 'created') summary.created += 1;
        else if (result.status === 'duplicate') summary.duplicate += 1;
        else reject(sendable[i].recordId, (result.errors ?? []).map((e) => `${e.field}: ${e.message}`).join('; ') || 'inválido');
      });
      commit(lastId);
      continue;
    }

    if (outcome.outcome === 'bad_request') {
      // O backend recusou o lote inteiro sem detalhe por evento: isolar evento a evento.
      logger.warn('lote recusado pelo backend; a enviar evento a evento', { status: outcome.status });
      for (const item of chunk) {
        if (item.normalized.ok) {
          const single = await sender.send([item.normalized.event]);
          if (single.outcome === 'ok') {
            const r = single.results[0];
            if (r.status === 'created') summary.created += 1;
            else if (r.status === 'duplicate') summary.duplicate += 1;
            else reject(item.recordId, (r.errors ?? []).map((e) => `${e.field}: ${e.message}`).join('; ') || 'inválido');
          } else if (single.outcome === 'bad_request') {
            reject(item.recordId, `recusado pelo backend (${single.status}${single.detail ? `: ${single.detail}` : ''})`);
          } else {
            logger.error('envio interrompido; nova tentativa no próximo ciclo', { motivo: single.reason ?? single.outcome });
            return { ...summary, status: single.outcome === 'auth' ? 'auth_error' : 'send_retry' };
          }
        }
        commit(item.recordId);
      }
      continue;
    }

    if (outcome.outcome === 'auth') {
      logger.error('credencial recusada (401/403): token inválido ou agente inativo. Eventos NÃO enviados.');
      return { ...summary, status: 'auth_error' };
    }
    if (outcome.outcome === 'config_error') {
      logger.error('o backend respondeu com erro de configuração; verifique AGENT_BACKEND_URL', { motivo: outcome.reason });
      return { ...summary, status: 'config_error' };
    }
    logger.error('envio falhou; nova tentativa no próximo ciclo (ponto de leitura mantido)', { motivo: outcome.reason });
    return { ...summary, status: 'send_retry' };
  }

  summary.status = 'sent';
  return summary;
}
