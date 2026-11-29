import { randomUUID } from 'node:crypto';
import { DEMO_HOSTNAME_PREFIX } from '@asvath/shared';

/**
 * Repositório em memória: mesma interface do repositório Prisma.
 * Usado nos testes automáticos (não há base de dados). NÃO é para produção.
 * Reproduz as restrições únicas, incluindo a corrida entre dois pedidos simultâneos.
 */
export function createMemoryRepository() {
  const computers = new Map(); // hostname -> {id, hostname}
  const agents = new Map(); // id -> agent
  const printers = new Map(); // `${computerId}|${name}` -> printer
  const jobs = new Map(); // eventKey -> job
  const users = new Map(); // id -> user
  const sessions = new Map(); // tokenHash -> session
  const yieldTick = () => new Promise((resolve) => setImmediate(resolve));


  const flatJobs = () =>
    [...jobs.values()].map((j) => ({
      ...j,
      hostname: [...computers.values()].find((c) => c.id === j.computerId)?.hostname,
      printerName: [...printers.values()].find((p) => p.id === j.printerId)?.name,
    }));
  const matches = (j, f = {}) => {
    const t = new Date(j.printedAt).getTime();
    if (f.from && t < f.from.getTime()) return false;
    if (f.to && t > f.to.getTime()) return false;
    if (f.computerId && j.computerId !== f.computerId) return false;
    if (f.printerId && j.printerId !== f.printerId) return false;
    if (f.windowsUser && (j.windowsUser ?? '').toLowerCase() !== f.windowsUser.toLowerCase()) return false;
    if (f.q && !j.documentName.toLowerCase().includes(f.q.toLowerCase())) return false;
    return true;
  };

  const uniqueViolation = () => Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  return {
    async ping() {},

    async findAgentByTokenHash(tokenHash) {
      for (const agent of agents.values()) {
        if (agent.tokenHash === tokenHash) {
          const computer = [...computers.values()].find((c) => c.id === agent.computerId);
          return { ...agent, hostname: computer.hostname };
        }
      }
      return null;
    },

    async touchAgent(agentId) {
      const agent = agents.get(agentId);
      if (agent) agent.lastSeenAt = new Date();
    },

    async createComputerAndAgent({ hostname, name, tokenHash }) {
      const computerExisted = computers.has(hostname);
      if (!computerExisted) computers.set(hostname, { id: randomUUID(), hostname, createdAt: new Date() });
      const computer = computers.get(hostname);
      const agent = { id: randomUUID(), computerId: computer.id, name, tokenHash, active: true, lastSeenAt: null, createdAt: new Date() };
      agents.set(agent.id, agent);
      return { computerId: computer.id, agentId: agent.id, computerExisted };
    },

    async saveEvent({ agent, event, rawEvent }) {
      if (jobs.has(event.eventKey)) return { created: false, jobId: jobs.get(event.eventKey).id };

      await yieldTick(); // permite que outro pedido passe à frente (simula a corrida)
      const printerKey = `${agent.computerId}|${event.printerName}`;
      if (!printers.has(printerKey)) {
        printers.set(printerKey, { id: randomUUID(), computerId: agent.computerId, name: event.printerName });
      }
      const printer = printers.get(printerKey);

      await yieldTick();
      try {
        if (jobs.has(event.eventKey)) throw uniqueViolation();
        const job = {
          id: randomUUID(),
          ...event,
          agentId: agent.id,
          computerId: agent.computerId,
          printerId: printer.id,
          receivedAt: new Date(),
          rawEvent: rawEvent ?? null,
        };
        jobs.set(event.eventKey, job);
        return { created: true, jobId: job.id };
      } catch (error) {
        if (error.code === 'P2002') return { created: false, jobId: jobs.get(event.eventKey).id };
        throw error;
      }
    },

    // ---------------- Fase 2: consulta ----------------
    async listJobs(filters, { sortBy = 'printedAt', sortDir = 'desc', skip = 0, take = 25 } = {}) {
      const rows = flatJobs().filter((j) => matches(j, filters));
      const dir = sortDir === 'asc' ? 1 : -1;
      const value = {
        printedAt: (j) => new Date(j.printedAt).getTime(),
        documentName: (j) => j.documentName.toLowerCase(),
        pages: (j) => j.pages,
        computer: (j) => j.hostname.toLowerCase(),
        printer: (j) => j.printerName.toLowerCase(),
      }[sortBy];
      rows.sort((a, b) => {
        const va = value(a);
        const vb = value(b);
        if (va === null || va === undefined) return vb === null || vb === undefined ? a.id.localeCompare(b.id) : 1; // nulos no fim
        if (vb === null || vb === undefined) return -1;
        return va < vb ? -dir : va > vb ? dir : a.id.localeCompare(b.id);
      });
      return { total: rows.length, items: rows.slice(skip, skip + take) };
    },

    async findJob(id) {
      return flatJobs().find((j) => j.id === id) ?? null;
    },

    async jobRows(filters, max) {
      const rows = flatJobs().filter((j) => matches(j, filters));
      rows.sort((a, b) => new Date(b.printedAt) - new Date(a.printedAt) || a.id.localeCompare(b.id));
      return rows.slice(0, max + 1);
    },

    async recentJobs(limit) {
      const rows = flatJobs();
      rows.sort((a, b) => new Date(b.printedAt) - new Date(a.printedAt) || a.id.localeCompare(b.id));
      return rows.slice(0, limit);
    },

    async listComputers() {
      return [...computers.values()].map((c) => ({ id: c.id, hostname: c.hostname, createdAt: c.createdAt ?? new Date(0) }));
    },
    async listPrinters() {
      return [...printers.values()].map((p) => ({
        id: p.id, name: p.name, computerId: p.computerId, hostname: [...computers.values()].find((c) => c.id === p.computerId)?.hostname,
      }));
    },
    async listAgents() {
      return [...agents.values()].map((a) => ({
        id: a.id, name: a.name, computerId: a.computerId, active: a.active, lastSeenAt: a.lastSeenAt ?? null,
        createdAt: a.createdAt ?? new Date(0), hostname: [...computers.values()].find((c) => c.id === a.computerId)?.hostname,
      }));
    },
    /** Utilização por impressora ou por computador: { id, jobs, pages, jobsWithoutPages, lastJobAt }. */
    async usageBy(kind) {
      const field = kind === 'printer' ? 'printerId' : 'computerId';
      const map = new Map();
      for (const j of jobs.values()) {
        let e = map.get(j[field]);
        if (!e) { e = { id: j[field], jobs: 0, pages: 0, jobsWithoutPages: 0, lastJobAt: null }; map.set(j[field], e); }
        e.jobs += 1;
        if (j.pages === null || j.pages === undefined) e.jobsWithoutPages += 1; else e.pages += j.pages;
        const t = new Date(j.printedAt);
        if (!e.lastJobAt || t > e.lastJobAt) e.lastJobAt = t;
      }
      return [...map.values()];
    },
    async hasDemoData() {
      return [...computers.values()].some((c) => c.hostname.startsWith(DEMO_HOSTNAME_PREFIX));
    },

    // ---------------- Fase 2: utilizadores e sessões ----------------
    async createUser({ email, name, passwordHash, role }) {
      if ([...users.values()].some((u) => u.email === email)) throw uniqueViolation();
      const user = { id: randomUUID(), email, name, passwordHash, role, active: true, createdAt: new Date(), lastLoginAt: null };
      users.set(user.id, user);
      return { ...user };
    },
    async findUserByEmail(email) {
      const u = [...users.values()].find((x) => x.email === email);
      return u ? { ...u } : null;
    },
    async findUserById(id) {
      const u = users.get(id);
      return u ? { ...u } : null;
    },
    async listUsers() {
      return [...users.values()].map(({ passwordHash, ...rest }) => ({ ...rest })).sort((a, b) => a.createdAt - b.createdAt);
    },
    async updateUser(id, data) {
      const u = users.get(id);
      if (!u) return null;
      Object.assign(u, data);
      return { ...u };
    },
    async createSession({ tokenHash, userId, expiresAt }) {
      const session = { id: randomUUID(), tokenHash, userId, expiresAt, createdAt: new Date() };
      sessions.set(tokenHash, session);
      return { ...session };
    },
    async findSession(tokenHash) {
      const s = sessions.get(tokenHash);
      if (!s) return null;
      const user = users.get(s.userId);
      return user ? { ...s, user: { ...user } } : null;
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash);
    },
    async deleteSessionsOfUser(userId) {
      for (const [k, s] of sessions) if (s.userId === userId) sessions.delete(k);
    },
    async deleteExpiredSessions(now) {
      for (const [k, s] of sessions) if (s.expiresAt <= now) sessions.delete(k);
    },

    // ---- apoio aos testes ----
    /** Insere um trabalho já completo (dados de teste). Cria computador/impressora se faltarem. */
    _seedJob({ hostname = 'PC-01', printerName = 'Impressora Sintética', ...job }) {
      if (!computers.has(hostname)) computers.set(hostname, { id: randomUUID(), hostname, createdAt: new Date() });
      const computer = computers.get(hostname);
      let agent = [...agents.values()].find((a) => a.computerId === computer.id);
      if (!agent) {
        agent = { id: randomUUID(), computerId: computer.id, name: `Agente ${hostname}`, tokenHash: randomUUID(), active: true, lastSeenAt: null, createdAt: new Date() };
        agents.set(agent.id, agent);
      }
      const key = `${computer.id}|${printerName}`;
      if (!printers.has(key)) printers.set(key, { id: randomUUID(), computerId: computer.id, name: printerName });
      const printer = printers.get(key);
      const row = {
        id: randomUUID(), eventKey: `${hostname}:${randomUUID()}`, agentId: agent.id, computerId: computer.id, printerId: printer.id,
        windowsUser: null, documentName: 'doc', pages: null, copies: null, sizeBytes: null, status: 'completed',
        printedAt: new Date(), receivedAt: new Date(), ...job,
      };
      jobs.set(row.eventKey, row);
      return row;
    },
    _setLastSeen(agentId, date) {
      agents.get(agentId).lastSeenAt = date;
    },
    _setActive(agentId, active) {
      agents.get(agentId).active = active;
    },
    _snapshot() {
      return {
        computers: [...computers.values()],
        agents: [...agents.values()],
        printers: [...printers.values()],
        jobs: [...jobs.values()],
      };
    },
  };
}
