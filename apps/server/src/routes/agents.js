import express from 'express';

export function agentsRouter({ repo }) {
  const router = express.Router();
  router.post('/heartbeat', async (req, res) => {
    await repo.touchAgent(req.agent.id);
    res.json({ status: 'ok', serverTime: new Date().toISOString() });
  });
  return router;
}
