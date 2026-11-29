import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiService } from '../core/api.service';
import { ComputersPage } from './computers';

const agent = (o: object = {}) => ({ id: 'a', name: 'ag', computerId: 'c', hostname: 'PC', synthetic: false, active: true, status: 'inactive', lastSeenAt: null, createdAt: '2026-01-01T00:00:00Z', version: null, ...o });
const comp = (id: string, hostname: string, status: string, agents: object[]) => ({ id, hostname, synthetic: false, status, agents, printers: 1, jobs: 0, pages: 0, jobsWithoutPages: 0, lastJobAt: null });

describe('ComputersPage', () => {
  it('distingue "Nunca comunicou" de "Inativo" e mostra "Ligado"', async () => {
    const api = { computers: async () => ({ items: [
      comp('1', 'PC-01', 'connected', [agent({ status: 'connected', lastSeenAt: new Date().toISOString() })]),
      comp('2', 'PC-03', 'inactive', [agent({ status: 'inactive', lastSeenAt: '2026-10-01T10:00:00Z' })]),
      comp('3', 'PC-04', 'inactive', [agent({ status: 'inactive', lastSeenAt: null })]),
    ] }) };
    TestBed.configureTestingModule({ imports: [ComputersPage], providers: [provideNoopAnimations(), { provide: ApiService, useValue: api }] });
    const fixture = TestBed.createComponent(ComputersPage);
    fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r, 30)); fixture.detectChanges();
    const rows: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(3);
    expect(rows[0].textContent).toContain('Ligado');
    expect(rows[1].textContent).toContain('Inativo');
    expect(rows[2].textContent).toContain('Nunca comunicou');
    expect(rows[2].textContent).not.toContain('Inativo');
  });
});
