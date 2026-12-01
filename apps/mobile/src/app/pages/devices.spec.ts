import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '../core/ionic';
import { ApiService } from '../core/api.service';
import { DevicesPage } from './devices';

const agent = (o: object = {}) => ({ id: 'a', name: 'ag', computerId: 'c', hostname: 'PC', synthetic: false, active: true, status: 'inactive', lastSeenAt: null, createdAt: '2026-01-01T00:00:00Z', version: null, ...o });
const comp = (id: string, hostname: string, status: string, agents: object[]) => ({ id, hostname, synthetic: false, status, agents, printers: 1, jobs: 0, pages: 0, jobsWithoutPages: 0, lastJobAt: null });

describe('DevicesPage (app)', () => {
  it('distingue Ligado / Inativo / Nunca comunicou / Desativado', async () => {
    const agents = [
      agent({ id: '1', hostname: 'PC-01', status: 'connected', lastSeenAt: new Date().toISOString() }),
      agent({ id: '3', hostname: 'PC-03', status: 'inactive', lastSeenAt: '2026-10-01T10:00:00Z' }),
      agent({ id: '4', hostname: 'PC-04', status: 'inactive', lastSeenAt: null }),
      agent({ id: '5', hostname: 'PC-05', status: 'disabled', lastSeenAt: null }),
    ];
    const api = {
      computers: async () => ({ items: [comp('1', 'PC-01', 'connected', [agents[0]]), comp('4', 'PC-04', 'inactive', [agents[2]])] }),
      agents: async () => ({ items: agents, inactiveAfterSeconds: 300 }),
      printers: async () => ({ items: [] }),
    };
    TestBed.configureTestingModule({ imports: [DevicesPage], providers: [provideIonicAngular(), { provide: ApiService, useValue: api }] });
    const f = TestBed.createComponent(DevicesPage);
    f.detectChanges(); await f.whenStable(); await new Promise((r) => setTimeout(r, 30)); f.detectChanges();
    const comps: string = f.nativeElement.textContent;
    expect(comps).toContain('Ligado');
    expect(comps).toContain('Nunca comunicou');
    f.componentInstance.tab.set('agents'); f.detectChanges();
    const ag: string = f.nativeElement.textContent;
    for (const label of ['Ligado', 'Inativo', 'Nunca comunicou', 'Desativado']) expect(ag).toContain(label);
  });
});
