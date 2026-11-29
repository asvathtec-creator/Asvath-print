import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiService, errorMessage } from '../core/api.service';
import { dash, endOfDayIso, formatNumber, pagesCell, startOfDayIso } from '../core/format';
import { Granularity, GroupRow, TimelinePoint } from '../core/models';
import { BarChart } from '../shared/bar-chart';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-stats',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatButtonToggleModule, StateView, BarChart],
  template: `
    <h1>Estatísticas</h1>
    <form class="toolbar-row" (ngSubmit)="load()">
      <mat-form-field appearance="outline"><mat-label>De</mat-label><input matInput type="date" name="from" [(ngModel)]="from" /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Até</mat-label><input matInput type="date" name="to" [(ngModel)]="to" /></mat-form-field>
      <button mat-flat-button type="submit">Aplicar</button>
    </form>
    <app-state [loading]="loading()" [error]="error()" (retry)="load()">
      <h2>Evolução por período</h2>
      <mat-button-toggle-group [value]="granularity()" (change)="granularity.set($event.value); load()" aria-label="Agrupamento">
        <mat-button-toggle value="day">Dia</mat-button-toggle><mat-button-toggle value="week">Semana</mat-button-toggle><mat-button-toggle value="month">Mês</mat-button-toggle>
      </mat-button-toggle-group>
      @if (timeline().length === 0) { <div class="state">Sem trabalhos neste período.</div> } @else { <app-bar-chart [data]="bars()" title="Trabalhos por período" /> }

      @for (g of groups; track g.key) {
        <h2>{{ g.title }}</h2>
        @if (g.rows().length === 0) { <div class="state">Sem dados.</div> } @else {
          <div class="table-wrap"><table>
            <thead><tr><th>{{ g.col }}</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th class="num">Sem nº de páginas</th></tr></thead>
            <tbody>@for (r of g.rows(); track $index) {
              <tr><td>{{ g.key === 'printer' ? r.hostname + ' / ' + dash(r.label) : dash(r.label) }}</td><td class="num">{{ n(r.jobs) }}</td><td class="num">{{ pages(r) }}</td><td class="num">{{ n(r.jobsWithoutPages) }}</td></tr>
            }</tbody>
          </table></div>
        }
      }
    </app-state>
  `,
})
export class StatsPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly dash = dash; readonly pages = pagesCell;
  from = ''; to = '';
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly granularity = signal<Granularity>('day');
  readonly timeline = signal<TimelinePoint[]>([]);
  readonly byUser = signal<GroupRow[]>([]); readonly byComputer = signal<GroupRow[]>([]); readonly byPrinter = signal<GroupRow[]>([]);
  readonly groups = [
    { key: 'user', title: 'Trabalhos por utilizador', col: 'Utilizador Windows', rows: this.byUser },
    { key: 'computer', title: 'Trabalhos por computador', col: 'Computador', rows: this.byComputer },
    { key: 'printer', title: 'Trabalhos por impressora', col: 'Impressora', rows: this.byPrinter },
  ];
  readonly bars = () => this.timeline().map((p) => ({ label: p.period, value: p.jobs }));
  ngOnInit(): void { void this.load(); }

  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    const f = { from: this.from ? startOfDayIso(this.from) : undefined, to: this.to ? endOfDayIso(this.to) : undefined };
    try {
      const [t, u, c, p] = await Promise.all([this.api.timeline(f, this.granularity()), this.api.by('user', f), this.api.by('computer', f), this.api.by('printer', f)]);
      this.timeline.set(t.items); this.byUser.set(u.items); this.byComputer.set(c.items); this.byPrinter.set(p.items);
    } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
