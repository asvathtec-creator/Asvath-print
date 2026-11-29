import express from 'express';
import helmet from 'helmet';
import { cors } from './lib/cors.js';
import { silentLogger } from './lib/logger.js';
import { createLoginLimiter } from './lib/rateLimit.js';
import { requireAgent } from './middlewares/auth.js';
import { createErrorHandler, notFound } from './middlewares/errors.js';
import { requireUser } from './middlewares/userAuth.js';
import { agentsRouter } from './routes/agents.js';
import { authRouter } from './routes/auth.js';
import { eventsRouter } from './routes/events.js';
import { healthRouter } from './routes/health.js';
import { queryRouter } from './routes/query.js';
import { usersRouter } from './routes/users.js';

const DEFAULTS = {
  sessionTtlHours: 12, agentInactiveAfterSeconds: 300, loginMaxAttempts: 5, loginWindowMinutes: 15,
  maxStatsRows: 200_000, maxReportRows: 50_000, defaultTimezone: 'Africa/Luanda', corsOrigins: [],
};

/**
 * Cria a aplicação Express. Recebe o repositório e a configuração por parâmetro (testável sem base de dados).
 *
 * Duas autenticações SEPARADAS:
 *  - agentes (token "asv_...") -> /api/v1/events e /api/v1/agents/heartbeat
 *  - utilizadores (token "usr_...") -> /api/v1/auth, /users e toda a API de consulta
 * CORS só para as origens de CORS_ORIGINS (os agentes não usam navegador, por isso não precisam de CORS).
 */
export function createApp({ repo, config: userConfig, logger = silentLogger, now = () => new Date(), limiter }) {
  const config = { ...DEFAULTS, ...userConfig };
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors(config.corsOrigins));

  // Registo mínimo de pedidos: método, caminho e estado. Sem cabeçalhos, corpo nem parâmetros de pesquisa.
  app.use((req, res, next) => {
    const started = Date.now();
    res.on('finish', () => {
      logger.info('pedido', { method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - started });
    });
    next();
  });

  app.use('/health', healthRouter({ repo }));

  // Agentes: a autenticação vem ANTES de ler o corpo (pedidos sem credencial não obrigam a processar JSON).
  app.use('/api/v1/events', requireAgent(repo), express.json({ limit: `${config.maxBodyKb}kb` }), eventsRouter({ repo, config }));
  app.use('/api/v1/agents', agentsRouter({ repo }));

  // Utilizadores.
  const requireUserMw = requireUser(repo, { now });
  const loginLimiter = limiter ?? createLoginLimiter({ max: config.loginMaxAttempts, windowMs: config.loginWindowMinutes * 60_000 });
  const smallJson = express.json({ limit: '16kb' });
  app.use('/api/v1/auth', smallJson, authRouter({ repo, limiter: loginLimiter, config, requireUserMw }));
  app.use('/api/v1/users', smallJson, usersRouter({ repo, requireUserMw }));
  app.use('/api/v1', queryRouter({ repo, config, requireUserMw, now }));

  app.use(notFound);
  app.use(createErrorHandler(logger));
  return app;
}
