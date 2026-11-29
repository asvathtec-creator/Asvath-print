import express from 'express';
import { requireAgent } from '../middlewares/auth.js';

/** Só o heartbeat do agente (autenticação de AGENTE). A consulta de agentes (GET /agents) é de utilizadores. */
export function agentsRouter({ repo }) {
  const router = express.Router();
  router.post('/heartbeat', requireAgent(repo), async (req, res) => {
    await repo.touchAgent(req.agent.id);
    res.json({ status: 'ok', serverTime: new Date().toISOString() });
  });
  return router;
}
