import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { ApiService } from '../core/api.service';
import { HistoryPage } from './history';

const job = (i: number) => ({ id: String(i), printedAt: '2026-11-02T09:00:00Z', receivedAt: '2026-11-02T09:00:01Z', computerId: 'c', hostname: 'PC', printerId: 'p', printerName: 'P', windowsUser: null, documentName: `Doc ${i}`, pages: null, copies: null, sizeBytes: null, status: 'completed', synthetic: false });

describe('HistoryPage (app)', () => {
  it('carrega a primeira página, acrescenta a seguinte e não mostra "null"', async () => {
    const calls: number[] = [];
    const api = { jobs: async (q: { page?: number }) => { calls.push(q.page ?? 1); return { items: [job(q.page === 2 ? 2 : 1)], total: 2, page: q.page ?? 1, pageSize: 20, totalPages: 2 }; } };
    TestBed.configureTestingModule({ imports: [HistoryPage], providers: [provideIonicAngular(), { provide: ApiService, useValue: api }] });
    const fixture = TestBed.createComponent(HistoryPage);
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.componentInstance.items().length).toBe(1);
    await fixture.componentInstance.more({ target: { complete: async () => undefined } } as never);
    expect(fixture.componentInstance.items().map((j) => j.documentName)).toEqual(['Doc 1', 'Doc 2']);
    expect(calls).toEqual([1, 2]);
    expect(fixture.nativeElement.textContent).not.toMatch(/null|undefined/);
  });
});
