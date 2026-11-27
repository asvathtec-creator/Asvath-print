/**
 * Cliente HTTPS do backend. Nunca regista o token.
 * Resultado de send():
 *  { outcome: 'ok', results }          200/201 (ou 400 com resultados por evento)
 *  { outcome: 'bad_request' }          400 sem resultados / 413: tentar evento a evento
 *  { outcome: 'auth' }                 401/403: credencial inválida ou agente inativo
 *  { outcome: 'retry', reason }        rede, timeout, 5xx, 429: tentar no ciclo seguinte
 *  { outcome: 'config_error', reason } outros 4xx (ex.: URL errado)
 */
export function createSender({ eventsUrl, heartbeatUrl, token, fetchImpl = fetch, timeoutMs = 20_000 }) {
  const headers = {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    'user-agent': 'asvath-print-agent/0.1',
  };

  async function send(events) {
    let response;
    try {
      response = await fetchImpl(eventsUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(events),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      return { outcome: 'retry', reason: `erro de rede: ${error.cause?.code ?? error.name}` };
    }

    let json = null;
    try {
      json = await response.json();
    } catch {
      /* corpo não JSON */
    }
    const results = Array.isArray(json?.results) ? json.results : null;
    const status = response.status;

    if (status === 200 || status === 201) {
      if (!results || results.length !== events.length) {
        return { outcome: 'retry', reason: 'resposta inesperada do backend' };
      }
      return { outcome: 'ok', results, status };
    }
    if (status === 400) {
      if (results && results.length === events.length) return { outcome: 'ok', results, status };
      return { outcome: 'bad_request', status, detail: json?.error?.message ?? null };
    }
    if (status === 413) return { outcome: 'bad_request', status, detail: 'pedido demasiado grande' };
    if (status === 401 || status === 403) return { outcome: 'auth', status };
    if (status === 429 || status >= 500) return { outcome: 'retry', reason: `backend respondeu ${status}` };
    return { outcome: 'config_error', status, reason: `backend respondeu ${status}` };
  }

  async function heartbeat() {
    if (!heartbeatUrl) return false;
    try {
      const response = await fetchImpl(heartbeatUrl, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  return { send, heartbeat };
}
