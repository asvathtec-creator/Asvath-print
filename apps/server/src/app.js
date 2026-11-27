import express from 'express';
import helmet from 'helmet';
import { silentLogger } from './lib/logger.js';
import { requireAgent } from './middlewares/auth.js';
import { createErrorHandler, notFound } from './middlewares/errors.js';
import { agentsRouter } from './routes/agents.js';
import { eventsRouter } from './routes/events.js';
import { healthRouter } from './routes/health.js';

/**
 * Cria a aplicação Express. Sem CORS (os clientes são agentes, não navegadores).
 * Recebe o repositório e a configuração por parâmetro (testável sem base de dados).
 */
export function createApp({ repo, config, logger = silentLogger }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());

  // Registo mínimo de pedidos: método, caminho e estado. Sem cabeçalhos nem corpo.
  app.use((req, res, next) => {
    const started = Date.now();
    res.on('finish', () => {
      logger.info('pedido', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms: Date.now() - started,
      });
    });
    next();
  });

  app.use('/health', healthRouter({ repo }));

  // A autenticação vem ANTES de ler o corpo: pedidos sem credencial não obrigam a processar JSON.
  app.use('/api/v1', requireAgent(repo));
  app.use(express.json({ limit: `${config.maxBodyKb}kb` }));
  app.use('/api/v1/events', eventsRouter({ repo, config }));
  app.use('/api/v1/agents', agentsRouter({ repo }));

  app.use(notFound);
  app.use(createErrorHandler(logger));
  return app;
}

