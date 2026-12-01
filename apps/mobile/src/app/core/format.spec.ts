import { DASH, ROLE_LABEL, agentChip, dash, endOfDayIso, formatBytes, formatDateTime, formatNumber, formatPeriod, formatRelative, pagesOrDash, roleLabel, pagesCell, pagesNote, pagesTotal, startOfDayIso } from './format';

describe('format', () => {
  it('campos ausentes mostram "—" e o zero verdadeiro mantém-se', () => {
    expect(dash(null)).toBe(DASH);
    expect(dash(undefined)).toBe(DASH);
    expect(dash('')).toBe(DASH);
    expect(dash(0)).toBe('0');
    expect(formatNumber(null)).toBe(DASH);
    expect(formatDateTime(undefined)).toBe(DASH);
    expect(formatDateTime('lixo')).toBe(DASH);
    expect(formatBytes(null)).toBe(DASH);
  });
  it('páginas de um grupo: "—" se nenhum trabalho tem páginas', () => {
    expect(pagesCell({ jobs: 3, pages: 0, jobsWithoutPages: 3 })).toBe(DASH);
    expect(pagesCell({ jobs: 3, pages: 10, jobsWithoutPages: 1 })).toBe('10');
    expect(pagesNote(0)).toBe('');
    expect(pagesNote(1)).toContain('1 trabalho');
    expect(pagesNote(4)).toContain('4 trabalhos');
  });
  it('total de páginas do resumo: "—" se nenhum trabalho tem páginas, senão o número', () => {
    expect(pagesTotal({ pages: 0, jobsWithPages: 0 })).toBe(DASH);
    expect(pagesTotal({ pages: 0, jobsWithPages: 0 })).toBe('—');
    expect(pagesTotal({ pages: 1200, jobsWithPages: 4 })).toBe(formatNumber(1200));
    expect(pagesTotal({ pages: 0, jobsWithPages: 2 })).toBe('0'); // há trabalhos com páginas e a soma é mesmo 0
  });
  it('datas de filtro => ISO com fuso', () => {
    expect(startOfDayIso('2026-11-29')).toMatch(/Z$/);
    expect(new Date(startOfDayIso('2026-11-29')!).getHours()).toBe(0);
    expect(new Date(endOfDayIso('2026-11-29')!).getHours()).toBe(23);
    expect(startOfDayIso('x')).toBeUndefined();
  });
  it('data com ano de 4 dígitos', () => {
    expect(formatDateTime('2026-11-28T12:00:00Z')).toMatch(/^\d{2}\/\d{2}\/2026/);
  });
  it('tempo relativo curto; passados 7 dias mostra a data', () => {
    const now = Date.parse('2026-11-28T12:00:00Z');
    expect(formatRelative('2026-11-28T11:59:50Z', now)).toBe('agora mesmo');
    expect(formatRelative('2026-11-28T10:00:00Z', now)).toMatch(/2.*h/);
    expect(formatRelative('2026-10-01T10:00:00Z', now)).toMatch(/^\d{2}\/\d{2}\/2026$/);
    expect(formatRelative(null, now)).toBe(DASH);
  });
  it('rótulos de período', () => {
    expect(formatPeriod('2026-11-28')).toBe('28/11/2026');
    expect(formatPeriod('2026-11-23', 'week')).toBe('Semana de 23/11/2026');
    expect(formatPeriod('2026-11')).toBe('11/2026');
  });
  it('estado do agente: "Nunca comunicou" é distinto de "Inativo"', () => {
    expect(agentChip('inactive', null).label).toBe('Nunca comunicou');
    expect(agentChip('inactive', '2026-11-01T10:00:00Z').label).toBe('Inativo');
    expect(agentChip('connected', '2026-11-28T10:00:00Z').label).toBe('Ligado');
    expect(agentChip('disabled', null).label).toBe('Desativado');
    expect(agentChip('none', null).label).toBe('Sem agente');
  });
  it('constantes exportadas existem (não são undefined) e as funções que as usam respondem', () => {
    expect(DASH).toBe('—');
    expect(ROLE_LABEL['ADMIN']).toBe('Administrador');
    expect(ROLE_LABEL['VIEWER']).toBe('Consulta');
    expect(roleLabel('ADMIN')).toBe('Administrador');
    expect(roleLabel('VIEWER')).toBe('Consulta');
    expect(roleLabel('OUTRO')).toBe('');
    expect(roleLabel(null)).toBe('');
    expect(roleLabel(undefined)).toBe('');
  });
  it('páginas de um total de relatório: "—" se nenhum trabalho tem páginas', () => {
    expect(pagesOrDash({ jobs: 5, jobsWithoutPages: 5, pages: 0 })).toBe(DASH);
    expect(pagesOrDash({ jobs: 0, jobsWithoutPages: 0, pages: 0 })).toBe(DASH);
    expect(pagesOrDash({ jobs: 5, jobsWithoutPages: 2, pages: 30 })).toBe(formatNumber(30));
    expect(pagesOrDash({ jobs: 3, jobsWithoutPages: 0, pages: 0 })).toBe('0');
  });
});
