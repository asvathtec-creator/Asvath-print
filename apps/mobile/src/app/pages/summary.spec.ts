import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '../core/ionic';
import { ApiService } from '../core/api.service';
import { SummaryPage } from './summary';

const summary = (o: object = {}) => ({ jobs: 5, pages: 0, jobsWithPages: 0, jobsWithoutPages: 5, activeComputers: 1, printers: 2, demoJobs: 0, recent: [], ...o });

async function render(s: object) {
  TestBed.configureTestingModule({ imports: [SummaryPage], providers: [provideIonicAngular(), { provide: ApiService, useValue: { summary: async () => s, meta: async () => ({ demoData: false }) } }] });
  const fixture = TestBed.createComponent(SummaryPage);
  fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r, 30)); fixture.detectChanges();
  return fixture;
}

describe('SummaryPage (app)', () => {
  it('"Páginas" mostra "—" quando nenhum trabalho tem páginas, com a nota; nunca "0" enganador', async () => {
    const f = await render(summary());
    const pages = f.nativeElement.querySelector('[data-testid="pages"]');
    expect(pages.textContent.trim()).toBe('—');
    expect(f.nativeElement.textContent).toContain('5 trabalhos sem número de páginas');
  });

  it('mostra o total quando há páginas', async () => {
    const f = await render(summary({ pages: 1200, jobsWithPages: 4, jobsWithoutPages: 1 }));
    expect(f.nativeElement.querySelector('[data-testid="pages"]').textContent.trim()).not.toBe('—');
    expect(f.nativeElement.textContent).toContain('1 trabalho sem número de páginas');
  });

  it('atividade recente: tempo relativo, "—" para utilizador ausente e selo de exemplo; nunca "null"', async () => {
    const job = { id: '1', printedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(), receivedAt: '', computerId: 'c', hostname: 'PC-01', printerId: 'p', printerName: 'Epson', windowsUser: null, documentName: 'Doc', pages: null, copies: null, sizeBytes: null, status: 'completed', synthetic: true };
    const f = await render(summary({ recent: [job] }));
    const text: string = f.nativeElement.textContent;
    expect(text).toContain('Exemplo');
    expect(text).toContain('—');
    expect(text).toMatch(/2.*h/);
    expect(text).not.toMatch(/null|undefined/);
  });
});
