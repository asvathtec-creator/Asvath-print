import { validatePrintJobEvent, validatePrintJobsBody } from '@asvath/shared';
import { errorBody } from '../lib/errors.js';

/**
 * Receção de trabalhos de impressão (um evento ou uma lista).
 *
 * - O computador e o agente vêm SEMPRE da credencial (parâmetro `agent`), nunca do corpo.
 * - Idempotente: o mesmo eventKey nunca cria dois registos.
 * - Resultado por evento: created | duplicate | invalid.
 *
 * Devolve { status, body } (HTTP) sem depender do Express, para ser testável.
 */
export async function ingestPrintJobs({ repo, agent, body, storeRawEvent = false }) {
  const structure = validatePrintJobsBody(body);
  if (!structure.ok) {
    return {
      status: 400,
      body: errorBody('VALIDATION_ERROR', 'Pedido inválido.', { details: structure.errors }),
    };
  }

  const keyPrefix = `${agent.hostname.toUpperCase()}:`;
  const results = [];
  const counts = { created: 0, duplicate: 0, invalid: 0 };

  for (let index = 0; index < structure.items.length; index += 1) {
    const checked = validatePrintJobEvent(structure.items[index]);
    const rawKey = structure.items[index]?.eventKey;
    const eventKey = typeof rawKey === 'string' ? rawKey : null;

    if (!checked.ok) {
      counts.invalid += 1;
      results.push({ index, eventKey, status: 'invalid', errors: checked.errors });
      continue;
    }

    // Evita que um agente ocupe chaves de outro computador.
    if (!checked.value.eventKey.toUpperCase().startsWith(keyPrefix)) {
      counts.invalid += 1;
      results.push({
        index,
        eventKey,
        status: 'invalid',
        errors: [{ field: 'eventKey', message: `deve começar por "${keyPrefix}" (hostname do agente)` }],
      });
      continue;
    }

    const { rawEvent, ...event } = checked.value;
    const saved = await repo.saveEvent({
      agent,
      event,
      rawEvent: storeRawEvent ? rawEvent : null,
    });

    if (saved.created) {
      counts.created += 1;
      results.push({ index, eventKey: event.eventKey, status: 'created' });
    } else {
      counts.duplicate += 1;
      results.push({ index, eventKey: event.eventKey, status: 'duplicate', message: 'Evento já recebido.' });
    }
  }

  // Não falha por causa do "visto por último": é informação auxiliar.
  try {
    await repo.touchAgent(agent.id);
  } catch {
    /* ignorado de propósito */
  }

  const summary = { total: results.length, ...counts };

  if (counts.invalid === results.length) {
    return {
      status: 400,
      body: { ...errorBody('VALIDATION_ERROR', 'Nenhum evento é válido.'), results, summary },
    };
  }
  return { status: counts.created > 0 ? 201 : 200, body: { results, summary } };
}
