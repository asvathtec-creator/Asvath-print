import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiService, errorMessage } from '../core/api.service';
import { dash, endOfDayIso, formatNumber, pagesNote, startOfDayIso } from '../core/format';
import { ReportGroup, ReportResult } from '../core/models';
import { StateView } from '../shared/state-view';

const GROUPS: Array<{ value: ReportGroup; label: string }> = [
  { value: 'day', label: 'Por dia' }, { value: 'week', label: 'Por semana' }, { value: 'month', label: 'Por mês' },
  { value: 'user', label: 'Por utilizador Windows' }, { value: 'computer', label: 'Por computador' }, { value: 'printer', label: 'Por impressora' },
  { value: 'none', label: 'Detalhe (um trabalho por linha)' },
];

@Component({
  selector: 'app-reports',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, StateView],
  template: `
    <h1>Relatórios</h1>
    <form class="toolbar-row" (ngSubmit)="preview()">
      <mat-form-field appearance="outline"><mat-label>De</mat-label><input matInput type="date" name="from" [(ngModel)]="from" required /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Até</mat-label><input matInput type="date" name="to" [(ngModel)]="to" required /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Agrupar</mat-label>
        <mat-select name="groupBy" [(ngModel)]="groupBy">@for (g of groups; track g.value) { <mat-option [value]="g.value">{{ g.label }}</mat-option> }</mat-select></mat-form-field>
      <button mat-flat-button type="submit" [disabled]="!from || !to">Pré-visualizar</button>
      <button mat-stroked-button type="button" (click)="download()" [disabled]="!from || !to || downloading()">{{ downloading() ? 'A exportar…' : 'Exportar CSV' }}</button>
    </form>
    @if (info()) { <p class="muted" role="status">{{ info() }}</p> }
    <app-state [loading]="loading()" [error]="error()" [empty]="!!report() && report()!.rows.length === 0" emptyText="Sem trabalhos neste período." (retry)="preview()">
      @if (report(); as r) {
        <div class="cards">
          <div class="kpi"><div class="value">{{ n(r.totals.jobs) }}</div><div class="label">Trabalhos</div></div>
          <div class="kpi"><div class="value">{{ r.totals.jobs === r.totals.jobsWithoutPages ? '—' : n(r.totals.pages) }}</div><div class="label">Páginas (só onde existem)</div>
            @if (note(r.totals.jobsWithoutPages)) { <div class="note">{{ note(r.totals.jobsWithoutPages) }}</div> }</div>
        </div>
        @if (r.demoJobs > 0) { <p class="badge demo">Inclui {{ r.demoJobs }} trabalho(s) de dados de exemplo (sintéticos)</p> }
        <div class="table-wrap"><table>
          @if (r.groupBy === 'none') {
            <thead><tr><th>Data e hora</th><th>Computador</th><th>Impressora</th><th>Utilizador</th><th>Documento</th><th class="num">Páginas</th><th class="num">Cópias</th></tr></thead>
            <tbody>@for (row of r.rows; track $index) { <tr><td>{{ row['printedAtLocal'] }}</td><td>{{ row['hostname'] }}</td><td>{{ row['printerName'] }}</td><td>{{ d(row['windowsUser']) }}</td><td>{{ row['documentName'] }}</td><td class="num">{{ d(row['pages']) }}</td><td class="num">{{ d(row['copies']) }}</td></tr> }</tbody>
          } @else {
            <thead><tr><th>Grupo</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th class="num">Sem nº de páginas</th></tr></thead>
            <tbody>@for (row of r.rows; track $index) { <tr><td>{{ d(row['group']) }}</td><td class="num">{{ n(+row['jobs']!) }}</td><td class="num">{{ +row['jobs']! === +row['jobsWithoutPages']! ? '—' : n(+row['pages']!) }}</td><td class="num">{{ n(+row['jobsWithoutPages']!) }}</td></tr> }</tbody>
          }
        </table></div>
        @if (r.truncated) { <p class="muted">A pré-visualização mostra os primeiros {{ r.previewLimit }} trabalhos. O CSV inclui todos.</p> }
        <p class="muted">Fuso horário do relatório: {{ r.timezone }}.</p>
      }
    </app-state>
  `,
})
export class ReportsPage {
  private readonly api = inject(ApiService);
  readonly groups = GROUPS;
  readonly n = formatNumber; readonly d = dash; readonly note = pagesNote;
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
