import { DASH, dash, endOfDayIso, formatBytes, formatDateTime, formatNumber, pagesCell, pagesNote, pagesTotal, startOfDayIso } from './format';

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
});
