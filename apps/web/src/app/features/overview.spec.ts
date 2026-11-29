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
    // Verifica o próprio cartão "Páginas impressas" (e não o texto da página inteira): o valor tem de ser "—", nunca "0".
    const card = (Array.from(fixture.nativeElement.querySelectorAll('.kpi')) as HTMLElement[]).find((k) => k.textContent?.includes('Páginas impressas'));
    expect(card?.querySelector('.value')?.textContent?.trim()).toBe('—');
  });

  it('mostra o total de páginas quando pelo menos um trabalho tem páginas', async () => {
    const api = {
      summary: async () => ({ jobs: 5, pages: 1200, jobsWithPages: 4, jobsWithoutPages: 1, activeComputers: 1, printers: 2, demoJobs: 0, recent: [] }),
      timeline: async () => ({ items: [], timezone: 'UTC' }),
    };
    TestBed.configureTestingModule({ imports: [OverviewPage], providers: [provideRouter([]), provideNoopAnimations(), { provide: ApiService, useValue: api }] });
    const fixture = TestBed.createComponent(OverviewPage);
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    const card = (Array.from(fixture.nativeElement.querySelectorAll('.kpi')) as HTMLElement[]).find((k) => k.textContent?.includes('Páginas impressas'));
    expect(card?.querySelector('.value')?.textContent?.trim()).not.toBe('—');
    expect(card?.textContent).toContain('1 trabalho sem número de páginas');
  });
});
