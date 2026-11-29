import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, errorMessage } from '../core/api.service';
import { DASH, dash, endOfDayIso, formatNumber, pagesNote, startOfDayIso } from '../core/format';
import { ReportGroup, ReportResult } from '../core/models';
import { AsvIcon } from '../shared/icon';
import { PageHead } from '../shared/page-head';
import { StateView } from '../shared/state-view';

const GROUPS: Array<{ value: ReportGroup; label: string }> = [
  { value: 'day', label: 'Por dia' }, { value: 'week', label: 'Por semana' }, { value: 'month', label: 'Por mês' },
  { value: 'user', label: 'Por utilizador Windows' }, { value: 'computer', label: 'Por computador' }, { value: 'printer', label: 'Por impressora' },
  { value: 'none', label: 'Detalhe (um trabalho por linha)' },
];

@Component({
  selector: 'app-reports',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatTooltipModule, StateView, AsvIcon, PageHead],
  template: `
    <div class="page">
      <asv-page-head title="Relatórios" subtitle="Escolha o período e o agrupamento, veja a pré-visualização e exporte em CSV." icon="file" />

      <form class="steps" (ngSubmit)="preview()" aria-label="Gerar relatório">
        <section class="card accent step">
          <header><span class="num-badge" aria-hidden="true">1</span><h2>Período</h2></header>
          <div class="field-row" style="padding-top: var(--s-2)">
            <mat-form-field appearance="outline"><mat-label>De</mat-label><asv-icon matIconPrefix name="calendar" [size]="18" /><input matInput type="date" name="from" [(ngModel)]="from" required /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Até</mat-label><asv-icon matIconPrefix name="calendar" [size]="18" /><input matInput type="date" name="to" [(ngModel)]="to" required /></mat-form-field>
          </div>
          @if (rangeInvalid()) { <p class="alert err" role="alert"><asv-icon name="alert" [size]="18" />A data inicial não pode ser posterior à data final.</p> }
        </section>
        <section class="card accent step">
          <header><span class="num-badge" aria-hidden="true">2</span><h2>Agrupamento</h2></header>
          <div class="field-row" style="padding-top: var(--s-2)">
            <mat-form-field appearance="outline"><mat-label>Agrupar</mat-label><asv-icon matIconPrefix name="layers" [size]="18" />
              <mat-select name="groupBy" [(ngModel)]="groupBy">@for (g of groups; track g.value) { <mat-option [value]="g.value">{{ g.label }}</mat-option> }</mat-select></mat-form-field>
          </div>
        </section>
        <section class="card accent step">
          <header><span class="num-badge" aria-hidden="true">3</span><h2>Pré-visualizar e exportar</h2></header>
          <div class="form-actions" style="padding-top: var(--s-2)">
            <span [matTooltip]="blockedReason()"><button mat-flat-button type="submit" [disabled]="!ready()"><asv-icon name="eye" [size]="18" /> Pré-visualizar</button></span>
            <span [matTooltip]="blockedReason()"><button mat-stroked-button type="button" (click)="download()" [disabled]="!ready() || downloading()"><asv-icon name="download" [size]="18" /> {{ downloading() ? 'A exportar…' : 'Exportar CSV' }}</button></span>
          </div>
          @if (blockedReason()) { <p class="hint" style="margin-top: var(--s-2)"><asv-icon name="info" [size]="16" />{{ blockedReason() }}</p> }
        </section>
      </form>

      @if (info()) { <p class="alert ok" role="status"><asv-icon name="check-circle" [size]="18" />{{ info() }}</p> }
      <app-state [loading]="loading()" [error]="error()" skeleton="table" [empty]="!!report() && report()!.rows.length === 0" emptyText="Sem trabalhos neste período."
                 emptyHint="Experimente um intervalo de datas mais largo." (retry)="preview()">
        @if (report(); as r) {
          <div class="cards">
            <div class="card accent kpi"><div class="kpi-top"><asv-icon name="file" [size]="18" /><span class="label">Trabalhos</span></div><div class="value">{{ n(r.totals.jobs) }}</div></div>
            <div class="card accent kpi"><div class="kpi-top"><asv-icon name="layers" [size]="18" /><span class="label">Páginas (só onde existem)</span></div><div class="value">{{ totalPages(r) }}</div>
              @if (note(r.totals.jobsWithoutPages)) { <div class="note"><asv-icon name="alert" [size]="14" />{{ note(r.totals.jobsWithoutPages) }}</div> }</div>
          </div>
          @if (r.demoJobs > 0) { <p class="alert warn"><asv-icon name="flask" [size]="18" />Inclui {{ r.demoJobs }} trabalho(s) de dados de exemplo (sintéticos)</p> }
          <div class="table-wrap"><table class="tbl">
            @if (r.groupBy === 'none') {
              <thead><tr><th>Data e hora</th><th>Computador</th><th>Impressora</th><th>Utilizador</th><th>Documento</th><th class="num">Páginas</th><th class="num">Cópias</th></tr></thead>
              <tbody>@for (row of r.rows; track $index) { <tr><td class="tnum">{{ row['printedAtLocal'] }}</td><td>{{ row['hostname'] }}</td><td>{{ row['printerName'] }}</td><td>{{ d(row['windowsUser']) }}</td><td><span class="ellipsis">{{ row['documentName'] }}</span></td><td class="num">{{ d(row['pages']) }}</td><td class="num">{{ d(row['copies']) }}</td></tr> }</tbody>
            } @else {
              <thead><tr><th>Grupo</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th class="num">Sem nº de páginas</th></tr></thead>
              <tbody>@for (row of r.rows; track $index) { <tr><td>{{ d(row['group']) }}</td><td class="num">{{ n(+row['jobs']!) }}</td><td class="num">{{ rowPages(row) }}</td><td class="num">{{ n(+row['jobsWithoutPages']!) }}</td></tr> }</tbody>
            }
          </table></div>
          @if (r.truncated) { <p class="hint"><asv-icon name="info" [size]="16" />A pré-visualização mostra os primeiros {{ r.previewLimit }} trabalhos. O CSV inclui todos.</p> }
          <p class="hint"><asv-icon name="info" [size]="16" />Fuso horário do relatório: {{ r.timezone }}.</p>
        }
      </app-state>
    </div>
  `,
  styles: `
    .steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: var(--s-4); align-items: start; }
    .step { padding-top: var(--s-5); } .step header { display: flex; align-items: center; gap: var(--s-2); }
    .num-badge { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--asv-navy); color: #fff; font-size: var(--asv-fs-xs); font-weight: 700; }
    .step .mat-mdc-form-field { width: 100%; }
  `,
})
export class ReportsPage {
  private readonly api = inject(ApiService);
  readonly groups = GROUPS;
  readonly n = formatNumber; readonly d = dash; readonly note = pagesNote;
  readonly rangeInvalid = () => !!this.from && !!this.to && this.from > this.to;
  readonly ready = () => !!this.from && !!this.to && !this.rangeInvalid();
  /** Explica porque os botões estão desativados (vazio quando estão disponíveis). */
  readonly blockedReason = () => (!this.from || !this.to ? 'Escolha as datas (De e Até) para continuar.' : this.rangeInvalid() ? 'Corrija o período: a data inicial é posterior à final.' : '');
  /** "—" se nenhum trabalho tem páginas (a soma 0 enganaria). */
  readonly totalPages = (r: ReportResult) => (r.totals.jobs === r.totals.jobsWithoutPages ? DASH : formatNumber(r.totals.pages));
  readonly rowPages = (row: Record<string, unknown>) => (+row['jobs']! === +row['jobsWithoutPages']! ? DASH : formatNumber(+row['pages']!));
  from = ''; to = ''; groupBy: ReportGroup = 'day';
  readonly loading = signal(false); readonly downloading = signal(false);
  readonly error = signal<string | null>(null); readonly info = signal<string | null>(null);
  readonly report = signal<ReportResult | null>(null);

  private filters() { return { from: startOfDayIso(this.from), to: endOfDayIso(this.to) }; }

  async preview(): Promise<void> {
    if (!this.from || !this.to) return;
    this.loading.set(true); this.error.set(null); this.info.set(null);
    try { this.report.set(await this.api.report(this.filters(), this.groupBy)); }
    catch (e) { this.report.set(null); this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }

  async download(): Promise<void> {
    this.downloading.set(true); this.error.set(null); this.info.set(null);
    try {
      const { blob, filename } = await this.api.reportCsv(this.filters(), this.groupBy);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
      this.info.set(`Ficheiro "${filename}" exportado.`);
    } catch (e) { this.error.set(await this.blobError(e)); } finally { this.downloading.set(false); }
  }

  /** Erros de pedidos que devolvem Blob vêm como Blob: lê o JSON de erro para mostrar a mensagem do servidor. */
  private async blobError(e: unknown): Promise<string> {
    const body = (e as { error?: unknown })?.error;
    if (body instanceof Blob) {
      try { return (JSON.parse(await body.text()) as { error?: { message?: string } }).error?.message ?? errorMessage(e); } catch { /* usa a mensagem genérica */ }
    }
    return errorMessage(e);
  }
}
