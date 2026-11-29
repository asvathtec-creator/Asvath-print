import express from 'express';
import { ApiError } from '../lib/errors.js';
import { isUuid, parseQuery, pickFilters } from '../lib/queryParams.js';
import { assertRowLimit, buildReport, csvFilename, reportToCsv } from '../services/reportService.js';
import {
  groupBy, isSyntheticHostname, presentAgent, presentJob, summary, timeline,
} from '../services/statsService.js';

const FILTERS = ['from', 'to', 'computerId', 'printerId', 'user', 'q'];

/** API de consulta (só leitura). Todas as rotas exigem sessão de utilizador (ADMIN ou VIEWER). */
export function queryRouter({ repo, config, requireUserMw, now = () => new Date() }) {
  const router = express.Router();
  router.use(requireUserMw);
  const tzOpts = { defaultTimezone: config.defaultTimezone };
  const ctx = () => ({ now: now(), inactiveAfterSeconds: config.agentInactiveAfterSeconds });

  async function rowsFor(filters, limit = config.maxStatsRows) {
    const rows = await repo.jobRows(filters, limit);
    assertRowLimit(rows, limit);
    return rows;
  }

  router.get('/meta', async (_req, res) => {
    res.json({
      demoData: await repo.hasDemoData(),
      agentInactiveAfterSeconds: config.agentInactiveAfterSeconds,
      defaultTimezone: config.defaultTimezone,
      serverTime: now().toISOString(),
    });
  });

  router.get('/print-jobs', async (req, res) => {
    const q = parseQuery(req.query, [...FILTERS, 'sortBy', 'sortDir', 'page', 'pageSize'], tzOpts);
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 25;
    const { total, items } = await repo.listJobs(pickFilters(q), {
      sortBy: q.sortBy ?? 'printedAt', sortDir: q.sortDir ?? 'desc', skip: (page - 1) * pageSize, take: pageSize,
    });
    res.json({ items: items.map(presentJob), total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  });

  router.get('/print-jobs/:id', async (req, res) => {
    if (!isUuid(req.params.id)) throw new ApiError(400, 'VALIDATION_ERROR', 'Identificador inválido.');
    const job = await repo.findJob(req.params.id);
    if (!job) throw new ApiError(404, 'NOT_FOUND', 'Trabalho não encontrado.');
    res.json(presentJob(job));
  });

  router.get('/stats/summary', async (req, res) => {
    const q = parseQuery(req.query, ['from', 'to'], tzOpts);
    const filters = pickFilters(q);
    const [rows, agents, printers, recent] = await Promise.all([rowsFor(filters), repo.listAgents(), repo.listPrinters(), repo.recentJobs(10)]);
    res.json(summary({ rows, agents: agents.map((a) => presentAgent(a, ctx())), printersCount: printers.length, recent }));
  });

  for (const by of ['user', 'computer', 'printer']) {
    router.get(`/stats/by-${by}`, async (req, res) => {
      const q = parseQuery(req.query, ['from', 'to', 'computerId', 'printerId', 'user'], tzOpts);
      res.json({ items: groupBy(await rowsFor(pickFilters(q)), by) });
    });
  }

  router.get('/stats/timeline', async (req, res) => {
    const q = parseQuery(req.query, ['from', 'to', 'computerId', 'printerId', 'user', 'granularity', 'tz'], tzOpts);
    const granularity = q.granularity ?? 'day';
    res.json({ granularity, timezone: q.tz, items: timeline(await rowsFor(pickFilters(q)), granularity, q.tz) });
  });

  router.get('/computers', async (req, res) => {
    parseQuery(req.query, [], tzOpts);
    const [computers, agents, printers, usage] = await Promise.all([repo.listComputers(), repo.listAgents(), repo.listPrinters(), repo.usageBy('computer')]);
    const usageById = new Map(usage.map((u) => [u.id, u]));
    const rank = { connected: 0, inactive: 1, disabled: 2 };
    res.json({
      items: computers.map((c) => {
        const mine = agents.filter((a) => a.computerId === c.id).map((a) => presentAgent(a, ctx()));
        const u = usageById.get(c.id);
        const best = mine.map((a) => a.status).sort((a, b) => rank[a] - rank[b])[0] ?? 'none';
        return {
          id: c.id, hostname: c.hostname, synthetic: isSyntheticHostname(c.hostname), status: best, agents: mine,
          printers: printers.filter((p) => p.computerId === c.id).length,
          jobs: u?.jobs ?? 0, pages: u?.pages ?? 0, jobsWithoutPages: u?.jobsWithoutPages ?? 0,
          lastJobAt: u?.lastJobAt ? new Date(u.lastJobAt).toISOString() : null,
        };
      }),
    });
  });

  router.get('/printers', async (req, res) => {
    parseQuery(req.query, [], tzOpts);
    const [printers, usage] = await Promise.all([repo.listPrinters(), repo.usageBy('printer')]);
    const usageById = new Map(usage.map((u) => [u.id, u]));
    res.json({
      items: printers.map((p) => {
        const u = usageById.get(p.id);
        return {
          id: p.id, name: p.name, computerId: p.computerId, hostname: p.hostname, synthetic: isSyntheticHostname(p.hostname),
          jobs: u?.jobs ?? 0, pages: u?.pages ?? 0, jobsWithoutPages: u?.jobsWithoutPages ?? 0,
          lastJobAt: u?.lastJobAt ? new Date(u.lastJobAt).toISOString() : null,
        };
      }),
    });
  });

  router.get('/agents', async (req, res) => {
    parseQuery(req.query, [], tzOpts);
    res.json({ items: (await repo.listAgents()).map((a) => presentAgent(a, ctx())), inactiveAfterSeconds: config.agentInactiveAfterSeconds });
  });

  router.get('/reports/print-jobs', async (req, res) => {
    const q = parseQuery(req.query, ['from', 'to', 'computerId', 'printerId', 'user', 'q', 'groupBy', 'format', 'tz'], tzOpts);
    const rows = await rowsFor(pickFilters(q), q.format === 'csv' ? config.maxReportRows : config.maxStatsRows);
    const { _all, ...rest } = buildReport({ rows, groupBy: q.groupBy ?? 'day', tz: q.tz, from: q.from, to: q.to, now: now() });
    if (q.format === 'csv') {
      const full = buildReport({ rows, groupBy: q.groupBy ?? 'day', tz: q.tz, from: q.from, to: q.to, now: now() });
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="${csvFilename(rest)}"`);
      return res.send(reportToCsv(full));
    }
    return res.json(rest);
  });

  return router;
}
