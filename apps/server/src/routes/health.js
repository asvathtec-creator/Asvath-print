import express from 'express';

export function healthRouter({ repo }) {
  const router = express.Router();
  router.get('/', async (_req, res) => {
    let db = 'ok';
    try {
      await repo.ping();
    } catch {
      db = 'error';
    }
    const status = db === 'ok' ? 'ok' : 'degraded';
    res.status(db === 'ok' ? 200 : 503).json({
      status,
      db,
      uptimeSeconds: Math.round(process.uptime()),
      time: new Date().toISOString(),
    });
  });
  return router;
}
