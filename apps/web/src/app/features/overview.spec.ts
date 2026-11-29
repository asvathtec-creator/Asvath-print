import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiService } from '../core/api.service';
import { OverviewPage } from './overview';

describe('OverviewPage', () => {
  it('avisa quando há trabalhos sem páginas e mostra "—" se nenhum tem páginas', async () => {
    const api = {
      summary: async () => ({ jobs: 5, pages: 0, jobsWithPages: 0, jobsWithoutPages: 5, activeComputers: 1, printers: 2, demoJobs: 0, recent: [] }),
      timeline: async () => ({ items: [], timezone: 'UTC' }),
    };
    TestBed.configureTestingModule({ imports: [OverviewPage], providers: [provideRouter([]), provideNoopAnimations(), { provide: ApiService, useValue: api }] });
    const fixture = TestBed.createComponent(OverviewPage);
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('5 trabalhos sem número de páginas');
    expect(text).toContain('—');
  });
});
