import { randomUUID } from 'node:crypto';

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
  const yieldTick = () => new Promise((resolve) => setImmediate(resolve));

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
      if (!computerExisted) computers.set(hostname, { id: randomUUID(), hostname });
      const computer = computers.get(hostname);
      const agent = { id: randomUUID(), computerId: computer.id, name, tokenHash, active: true, lastSeenAt: null };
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

    // ---- apoio aos testes ----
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
