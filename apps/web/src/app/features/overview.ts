import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../core/api.service';
import { dash, formatDateTime, formatNumber, formatRelative, pagesNote, pagesTotal } from '../core/format';
import { Granularity, Summary, TimelinePoint } from '../core/models';
import { BarChart } from '../shared/bar-chart';
import { AsvChip } from '../shared/chip';
import { AsvIcon } from '../shared/icon';
import { PageHead } from '../shared/page-head';
import { Segmented } from '../shared/segmented';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-overview',
  imports: [StateView, BarChart, Segmented, RouterLink, MatTooltipModule, AsvIcon, AsvChip, PageHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <asv-page-head title="Visão geral" subtitle="Resumo da atividade de impressão em todos os computadores monitorizados." icon="dashboard" />
      <app-state [loading]="loading()" [error]="error()" skeleton="cards" (retry)="load()">
        @if (summary(); as s) {
          <div class="cards">
            <div class="card accent kpi">
              <div class="kpi-top"><asv-icon name="file" [size]="18" /><span class="label">Trabalhos de impressão</span></div>
              <div class="value">{{ n(s.jobs) }}</div>
              @if (s.demoJobs > 0) { <div class="note info"><asv-icon name="flask" [size]="14" />{{ n(s.demoJobs) }} de dados de exemplo</div> }
            </div>
            <div class="card accent kpi">
              <div class="kpi-top"><asv-icon name="layers" [size]="18" /><span class="label">Páginas impressas</span></div>
              <div class="value">{{ total(s) }}</div>
              <div class="label muted">só onde o Windows indica as páginas</div>
              @if (note(s.jobsWithoutPages)) { <div class="note"><asv-icon name="alert" [size]="14" />{{ note(s.jobsWithoutPages) }}</div> }
            </div>
            <div class="card accent kpi">
              <div class="kpi-top"><asv-icon name="monitor" [size]="18" /><span class="label">Computadores ativos</span></div>
              <div class="value">{{ n(s.activeComputers) }}</div>
            </div>
            <div class="card accent kpi">
              <div class="kpi-top"><asv-icon name="printer" [size]="18" /><span class="label">Impressoras identificadas</span></div>
              <div class="value">{{ n(s.printers) }}</div>
            </div>
          </div>

          <section class="card" aria-labelledby="h-evolucao">
            <div class="section-title">
              <asv-icon name="chart" /><h2 id="h-evolucao">Evolução</h2><span class="grow"></span>
              <asv-segmented [options]="periods" [value]="granularity()" label="Período de agrupamento" (changed)="setGranularity($event)" />
            </div>
            @if (timeline().length === 0) { <div class="alert info"><asv-icon name="info" [size]="18" />Sem trabalhos para desenhar a evolução.</div> }
            @else { <app-bar-chart [data]="bars()" [granularity]="granularity()" title="Trabalhos de impressão por período" /> }
          </section>

          <section aria-labelledby="h-recente">
            <div class="section-title"><asv-icon name="history" /><h2 id="h-recente">Atividade recente</h2></div>
            @if (s.recent.length === 0) { <div class="alert info"><asv-icon name="info" [size]="18" />Ainda não há trabalhos registados.</div> }
            @else {
              <div class="table-wrap"><table class="tbl">
                <thead><tr><th>Quando</th><th>Documento</th><th>Computador</th><th>Impressora</th><th>Utilizador</th><th class="num">Páginas</th></tr></thead>
                <tbody>@for (j of s.recent; track j.id) {
                  <tr>
                    <td class="tnum" [matTooltip]="dt(j.printedAt)">{{ rel(j.printedAt) }}</td>
                    <td><span class="cell-main"><span class="ellipsis" [title]="j.documentName">{{ j.documentName }}</span>@if (j.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</span></td>
                    <td>{{ j.hostname }}</td>
                    <td><span class="cell-main"><asv-icon name="printer" [size]="16" />{{ j.printerName }}</span></td>
                    <td>{{ d(j.windowsUser) }}</td>
                    <td class="num">{{ n(j.pages) }}</td>
                  </tr>
                }</tbody>
              </table></div>
              <p class="more"><a routerLink="/historico">Ver o histórico completo <asv-icon name="chevrons-right" [size]="16" /></a></p>
            }
          </section>
        }
      </app-state>
    </div>
  `,
  styles: `.grow { flex: 1; } .more { margin-top: var(--s-3); } .more a { display: inline-flex; align-items: center; gap: 4px; font-weight: 500; }`,
})
export class OverviewPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly rel = (iso: string) => formatRelative(iso);
  readonly note = pagesNote; readonly total = pagesTotal;
  readonly periods = [{ value: 'day', label: 'Dia' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }];
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly summary = signal<Summary | null>(null);
  readonly timeline = signal<TimelinePoint[]>([]);
  readonly granularity = signal<Granularity>('day');
  readonly bars = () => this.timeline().map((p) => ({ label: p.period, value: p.jobs }));

  ngOnInit(): void { void this.load(); }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [summary, timeline] = await Promise.all([this.api.summary(), this.api.timeline({}, this.granularity())]);
      this.summary.set(summary);
      this.timeline.set(timeline.items);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  async setGranularity(value: string): Promise<void> {
    const g = value as Granularity;
    this.granularity.set(g);
    try { this.timeline.set((await this.api.timeline({}, g)).items); } catch (e) { this.error.set(errorMessage(e)); }
  }
}
