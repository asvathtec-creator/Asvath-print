import express from 'express';
import { login, presentUser } from '../services/userService.js';

export function authRouter({ repo, limiter, config, requireUserMw }) {
  const router = express.Router();
  router.post('/login', async (req, res) => {
    const result = await login({ repo, limiter, body: req.body, ip: req.ip ?? 'desconhecido', ttlHours: config.sessionTtlHours });
    res.json(result);
  });
  router.post('/logout', requireUserMw, async (req, res) => {
    await repo.deleteSession(req.sessionTokenHash);
    res.status(204).end();
  });
  router.get('/me', requireUserMw, async (req, res) => {
    const user = await repo.findUserById(req.user.id);
    res.json({ user: presentUser(user) });
  });
  return router;
}
