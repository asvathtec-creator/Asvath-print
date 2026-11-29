import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiService } from '../core/api.service';
import { JobsPage } from './jobs';

const job = (o: object = {}) => ({ id: '1', printedAt: '2026-11-02T09:00:00Z', receivedAt: '2026-11-02T09:00:01Z', computerId: 'c', hostname: 'DEMO-PC-01', printerId: 'p', printerName: 'P', windowsUser: null, documentName: 'DEMO - x', pages: null, copies: null, sizeBytes: null, status: 'completed', synthetic: true, ...o });

describe('JobsPage', () => {
  it('mostra "—" nos campos ausentes e o selo de exemplo; nunca "null"', async () => {
    const api = { jobs: async () => ({ items: [job()], total: 1, page: 1, pageSize: 25, totalPages: 1 }), computers: async () => ({ items: [] }), printers: async () => ({ items: [] }) };
    TestBed.configureTestingModule({ imports: [JobsPage], providers: [provideNoopAnimations(), { provide: ApiService, useValue: api }] });
    const fixture = TestBed.createComponent(JobsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('—');
    expect(text).toContain('Exemplo');
    expect(text).not.toMatch(/null|undefined/);
  });
  it('estado vazio e estado de erro', async () => {
    let fail = false;
    const api = { jobs: async () => { if (fail) throw new Error('falhou'); return { items: [], total: 0, page: 1, pageSize: 25, totalPages: 1 }; }, computers: async () => ({ items: [] }), printers: async () => ({ items: [] }) };
    TestBed.configureTestingModule({ imports: [JobsPage], providers: [provideNoopAnimations(), { provide: ApiService, useValue: api }] });
    const fixture = TestBed.createComponent(JobsPage);
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhum trabalho corresponde');
    fail = true;
    await fixture.componentInstance.load(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('falhou');
  });
});
