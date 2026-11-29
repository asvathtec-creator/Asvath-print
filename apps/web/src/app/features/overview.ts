import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../core/api.service';
import { DASH, dash, formatDateTime, formatNumber, pagesNote } from '../core/format';
import { Granularity, Summary, TimelinePoint } from '../core/models';
import { BarChart } from '../shared/bar-chart';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-overview',
  imports: [StateView, BarChart, MatButtonToggleModule, RouterLink],
  template: `
    <h1>Visão geral</h1>
    <app-state [loading]="loading()" [error]="error()" (retry)="load()">
      @if (summary(); as s) {
        <div class="cards">
          <div class="kpi"><div class="value">{{ n(s.jobs) }}</div><div class="label">Trabalhos de impressão</div></div>
          <div class="kpi">
            <div class="value">{{ s.jobsWithPages === 0 ? DASH : n(s.pages) }}</div>
            <div class="label">Páginas impressas (só onde o Windows as indica)</div>
            @if (note(s.jobsWithoutPages)) { <div class="note">{{ note(s.jobsWithoutPages) }}</div> }
          </div>
          <div class="kpi"><div class="value">{{ n(s.activeComputers) }}</div><div class="label">Computadores ativos</div></div>
          <div class="kpi"><div class="value">{{ n(s.printers) }}</div><div class="label">Impressoras identificadas</div></div>
        </div>

        <h2>Evolução</h2>
        <mat-button-toggle-group [value]="granularity()" (change)="setGranularity($event.value)" aria-label="Período de agrupamento">
          <mat-button-toggle value="day">Dia</mat-button-toggle>
          <mat-button-toggle value="week">Semana</mat-button-toggle>
          <mat-button-toggle value="month">Mês</mat-button-toggle>
        </mat-button-toggle-group>
        @if (timeline().length === 0) { <div class="state">Sem trabalhos para desenhar a evolução.</div> }
        @else { <app-bar-chart [data]="bars()" title="Trabalhos de impressão por período" /> }

        <h2>Atividade recente</h2>
        @if (s.recent.length === 0) { <div class="state">Ainda não há trabalhos registados.</div> }
        @else {
          <div class="table-wrap"><table>
            <thead><tr><th>Data e hora</th><th>Documento</th><th>Computador</th><th>Impressora</th><th>Utilizador</th><th class="num">Páginas</th></tr></thead>
            <tbody>@for (j of s.recent; track j.id) {
              <tr><td>{{ dt(j.printedAt) }}</td><td>{{ j.documentName }} @if (j.synthetic) { <span class="badge demo">Exemplo</span> }</td><td>{{ j.hostname }}</td><td>{{ j.printerName }}</td><td>{{ d(j.windowsUser) }}</td><td class="num">{{ n(j.pages) }}</td></tr>
            }</tbody>
          </table></div>
          <p><a routerLink="/historico">Ver o histórico completo</a></p>
        }
      }
    </app-state>
  `,
})
export class OverviewPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly DASH = DASH;
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly note = pagesNote;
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

  async setGranularity(value: Granularity): Promise<void> {
    this.granularity.set(value);
    try { this.timeline.set((await this.api.timeline({}, value)).items); } catch (e) { this.error.set(errorMessage(e)); }
  }
}
