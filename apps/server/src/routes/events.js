import express from 'express';
import { ingestPrintJobs } from '../services/eventService.js';

export function eventsRouter({ repo, config }) {
  const router = express.Router();
  router.post('/print-jobs', async (req, res) => {
    const { status, body } = await ingestPrintJobs({
      repo,
      agent: req.agent,
      body: req.body,
      storeRawEvent: config.storeRawEvent,
    });
    res.status(status).json(body);
  });
  return router;
}
