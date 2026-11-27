// Logger mínimo em linhas JSON. NUNCA passar tokens, cabeçalhos ou corpos de pedidos.
export function createLogger({ level = 'info', sink = console } = {}) {
  const order = { debug: 10, info: 20, warn: 30, error: 40 };
  const min = order[level] ?? 20;
  const write = (lvl, msg, fields) => {
    if (order[lvl] < min) return;
    const line = JSON.stringify({ ts: new Date().toISOString(), level: lvl, msg, ...fields });
    (lvl === 'error' ? sink.error : sink.log)(line);
  };
  return {
    debug: (msg, fields) => write('debug', msg, fields),
    info: (msg, fields) => write('info', msg, fields),
    warn: (msg, fields) => write('warn', msg, fields),
    error: (msg, fields) => write('error', msg, fields),
  };
}

export const silentLogger = { debug() {}, info() {}, warn() {}, error() {} };
