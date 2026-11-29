import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiService, errorMessage } from '../core/api.service';
import { dash, endOfDayIso, formatNumber, pagesCell, startOfDayIso } from '../core/format';
import { Granularity, GroupRow, TimelinePoint } from '../core/models';
import { BarChart } from '../shared/bar-chart';
import { AsvIcon } from '../shared/icon';
import { IconName } from '../shared/icons';
import { PageHead } from '../shared/page-head';
import { Segmented } from '../shared/segmented';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-stats',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, StateView, BarChart, AsvIcon, PageHead, Segmented],
  template: `
    <div class="page">
      <asv-page-head title="Estatísticas" subtitle="Evolução e distribuição dos trabalhos por utilizador, computador e impressora." icon="chart" />
      <form class="card" (ngSubmit)="load()" aria-label="Período das estatísticas">
        <div class="field-row" style="padding-top: 0">
          <mat-form-field appearance="outline"><mat-label>De</mat-label><asv-icon matIconPrefix name="calendar" [size]="18" /><input matInput type="date" name="from" [(ngModel)]="from" /></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Até</mat-label><asv-icon matIconPrefix name="calendar" [size]="18" /><input matInput type="date" name="to" [(ngModel)]="to" /></mat-form-field>
        </div>
        @if (rangeInvalid()) { <p class="alert err" role="alert"><asv-icon name="alert" [size]="18" />A data inicial não pode ser posterior à data final.</p> }
        <div class="form-actions"><button mat-flat-button type="submit" [disabled]="rangeInvalid()">Aplicar</button></div>
      </form>

      <app-state [loading]="loading()" [error]="error()" skeleton="table" (retry)="load()">
        <section class="card" aria-labelledby="h-evo">
          <div class="section-title"><asv-icon name="chart" /><h2 id="h-evo">Evolução por período</h2><span class="grow"></span>
            <asv-segmented [options]="periods" [value]="granularity()" label="Agrupamento" (changed)="setGranularity($event)" /></div>
          @if (timeline().length === 0) { <div class="alert info"><asv-icon name="info" [size]="18" />Sem trabalhos neste período.</div> }
          @else { <app-bar-chart [data]="bars()" [granularity]="granularity()" title="Trabalhos por período" /> }
        </section>

        @for (g of groups; track g.key) {
          <section [attr.aria-labelledby]="'h-' + g.key">
            <div class="section-title"><asv-icon [name]="g.icon" /><h2 [id]="'h-' + g.key">{{ g.title }}</h2></div>
            @if (g.rows().length === 0) { <div class="alert info"><asv-icon name="info" [size]="18" />Sem dados neste período.</div> } @else {
              <div class="table-wrap"><table class="tbl">
                <thead><tr><th>{{ g.col }}</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th class="num">Sem nº de páginas</th></tr></thead>
                <tbody>@for (r of g.rows(); track $index) {
                  <tr>
                    <td>{{ g.key === 'printer' ? r.hostname + ' / ' + dash(r.label) : dash(r.label) }}</td>
                    <td class="num"><span class="meter-cell"><span class="meter" aria-hidden="true"><span [style.width.%]="share(g.rows(), r)"></span></span><span class="tnum">{{ n(r.jobs) }}</span></span></td>
                    <td class="num">{{ pages(r) }}</td><td class="num">{{ n(r.jobsWithoutPages) }}</td>
                  </tr>
                }</tbody>
              </table></div>
            }
          </section>
        }
      </app-state>
    </div>
  `,
  styles: `.grow { flex: 1; }`,
})
export class StatsPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly dash = dash; readonly pages = pagesCell;
  from = ''; to = '';
  readonly periods = [{ value: 'day', label: 'Dia' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }];
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly granularity = signal<Granularity>('day');
  readonly timeline = signal<TimelinePoint[]>([]);
  readonly byUser = signal<GroupRow[]>([]); readonly byComputer = signal<GroupRow[]>([]); readonly byPrinter = signal<GroupRow[]>([]);
  readonly groups: Array<{ key: string; title: string; col: string; icon: IconName; rows: () => GroupRow[] }> = [
    { key: 'user', title: 'Trabalhos por utilizador', col: 'Utilizador Windows', icon: 'users', rows: this.byUser },
    { key: 'computer', title: 'Trabalhos por computador', col: 'Computador', icon: 'monitor', rows: this.byComputer },
    { key: 'printer', title: 'Trabalhos por impressora', col: 'Impressora', icon: 'printer', rows: this.byPrinter },
  ];
  readonly bars = () => this.timeline().map((p) => ({ label: p.period, value: p.jobs }));
  readonly rangeInvalid = () => !!this.from && !!this.to && this.from > this.to;
  /** Largura (%) da mini barra: trabalhos da linha relativamente ao maior do grupo. */
  share(rows: GroupRow[], r: GroupRow): number { const max = Math.max(1, ...rows.map((x) => x.jobs)); return (r.jobs / max) * 100; }
  ngOnInit(): void { void this.load(); }

  setGranularity(value: string): void { this.granularity.set(value as Granularity); void this.load(); }

  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    const f = { from: this.from ? startOfDayIso(this.from) : undefined, to: this.to ? endOfDayIso(this.to) : undefined };
    try {
      const [t, u, c, p] = await Promise.all([this.api.timeline(f, this.granularity()), this.api.by('user', f), this.api.by('computer', f), this.api.by('printer', f)]);
      this.timeline.set(t.items); this.byUser.set(u.items); this.byComputer.set(c.items); this.byPrinter.set(p.items);
    } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
