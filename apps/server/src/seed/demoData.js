// DADOS DE EXEMPLO (SINTÉTICOS). Nada aqui é uma impressão real da ASVATH.
// Computadores "DEMO-PC-xx", agentes "DEMO - ...", documentos "DEMO - ...". Gerador determinístico.
import { DEMO_HOSTNAME_PREFIX } from '@asvath/shared';

function prng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COMPUTERS = [
  { hostname: `${DEMO_HOSTNAME_PREFIX}PC-01`, printers: ['DEMO - Epson L3250 (balcão)', 'DEMO - Plotter HP DesignJet'], seenMinutesAgo: 1 },
  { hostname: `${DEMO_HOSTNAME_PREFIX}PC-02`, printers: ['DEMO - Canon iR2625 (escritório)'], seenMinutesAgo: 3 },
  { hostname: `${DEMO_HOSTNAME_PREFIX}PC-03`, printers: ['DEMO - Epson L3250 (balcão)'], seenMinutesAgo: 600 }, // inativo
  { hostname: `${DEMO_HOSTNAME_PREFIX}PC-04`, printers: ['DEMO - Impressora de etiquetas'], seenMinutesAgo: null }, // nunca comunicou
];
const USERS = ['demo.ana', 'demo.bruno', 'demo.carla', 'demo.diogo'];
const DOCS = ['DEMO - Orçamento vinil perfurado', 'DEMO - Cartaz A3 promoção', 'DEMO - Fatura cliente 0042', 'DEMO - Cartões de visita', 'DEMO - Autocolantes viatura', 'DEMO - Menu restaurante', 'DEMO - Relatório mensal, versão "final"', 'DEMO - =Teste de fórmula', 'DEMO - Planta; escala 1:50'];

/** Devolve { computers, jobs } com `daysBack` dias de histórico. Alguns trabalhos sem páginas, utilizador ou cópias. */
export function generateDemoData({ now = new Date(), daysBack = 45, seed = 2026 } = {}) {
  const rand = prng(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const jobs = [];
  let n = 0;
  for (let day = daysBack; day >= 0; day -= 1) {
    const weekday = new Date(now.getTime() - day * 86_400_000).getUTCDay();
    const count = weekday === 0 ? 0 : weekday === 6 ? Math.floor(rand() * 4) : 3 + Math.floor(rand() * 9);
    for (let i = 0; i < count; i += 1) {
      const computer = pick(COMPUTERS.slice(0, 3));
      const printedAt = new Date(now.getTime() - day * 86_400_000 - Math.floor(rand() * 9 * 3_600_000) - 60_000);
      n += 1;
      jobs.push({
        eventKey: `${computer.hostname}:DEMO:${n}`,
        hostname: computer.hostname,
        printerName: pick(computer.printers),
        printedAt,
        windowsUser: rand() < 0.2 ? null : pick(USERS),
        documentName: pick(DOCS),
        pages: rand() < 0.25 ? null : 1 + Math.floor(rand() * 40),
        copies: rand() < 0.4 ? null : 1 + Math.floor(rand() * 5),
        sizeBytes: rand() < 0.3 ? null : 20_000 + Math.floor(rand() * 5_000_000),
        status: 'completed',
      });
    }
  }
  return { computers: COMPUTERS, jobs };
}
