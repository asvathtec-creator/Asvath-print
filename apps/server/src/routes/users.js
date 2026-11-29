import express from 'express';
import { ApiError } from '../lib/errors.js';
import { isUuid } from '../lib/queryParams.js';
import { requireRole } from '../middlewares/userAuth.js';
import { createUser, presentUser, resetPasswordByAdmin, updateUserByAdmin } from '../services/userService.js';

export function usersRouter({ repo, requireUserMw }) {
  const router = express.Router();
  router.use(requireUserMw, requireRole('ADMIN'));
  const idParam = (req) => {
    if (!isUuid(req.params.id)) throw new ApiError(400, 'VALIDATION_ERROR', 'Identificador inválido.');
    return req.params.id;
  };

  router.get('/', async (_req, res) => {
    res.json({ items: (await repo.listUsers()).map(presentUser) });
  });
  router.post('/', async (req, res) => {
    const user = await createUser(repo, req.body ?? {});
    res.status(201).json(presentUser(user));
  });
  router.patch('/:id', async (req, res) => {
    res.json(await updateUserByAdmin(repo, req.user, idParam(req), req.body));
  });
  router.post('/:id/reset-password', async (req, res) => {
    res.json(await resetPasswordByAdmin(repo, idParam(req), req.body));
  });
  return router;
}
