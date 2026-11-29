import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, errorMessage } from '../core/api.service';
import { dash, endOfDayIso, formatBytes, formatDateTime, formatNumber, startOfDayIso } from '../core/format';
import { ComputerRow, JobQuery, Paged, PrintJob, PrinterRow } from '../core/models';
import { AsvChip } from '../shared/chip';
import { AsvIcon } from '../shared/icon';
import { PageHead } from '../shared/page-head';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-job-detail',
  imports: [MatDialogModule, MatButtonModule, AsvIcon],
  template: `
    <h2 mat-dialog-title class="dtitle"><asv-icon name="file" />Detalhe do trabalho</h2>
    <mat-dialog-content>
      @if (job(); as j) {
        <dl class="dl">
          <dt>Documento</dt><dd>{{ j.documentName }}</dd>
          <dt>Data e hora</dt><dd class="tnum">{{ dt(j.printedAt) }}</dd>
          <dt>Computador</dt><dd>{{ j.hostname }}</dd>
          <dt>Impressora</dt><dd>{{ j.printerName }}</dd>
          <dt>Utilizador Windows</dt><dd>{{ d(j.windowsUser) }}</dd>
          <dt>Páginas</dt><dd class="tnum">{{ n(j.pages) }}</dd>
          <dt>Cópias</dt><dd class="tnum">{{ n(j.copies) }}</dd>
          <dt>Tamanho</dt><dd class="tnum">{{ bytes(j.sizeBytes) }}</dd>
          <dt>Estado</dt><dd>{{ j.status === 'completed' ? 'Concluído' : j.status }}</dd>
          <dt>Recebido pelo servidor</dt><dd class="tnum">{{ dt(j.receivedAt) }}</dd>
        </dl>
        @if (j.synthetic) { <p class="alert warn"><asv-icon name="flask" [size]="18" />Dados de exemplo (sintéticos) — não é uma impressão real</p> }
      }
    </mat-dialog-content>
    <mat-dialog-actions><button mat-flat-button mat-dialog-close type="button">Fechar</button></mat-dialog-actions>
  `,
  styles: `
    .dtitle { display: flex; align-items: center; gap: var(--s-2); color: var(--asv-navy); } .dtitle asv-icon { color: var(--asv-accent); }
    .dl { display: grid; grid-template-columns: 11rem 1fr; gap: var(--s-2) var(--s-4); margin: 0 0 var(--s-3); }
    dt { color: var(--asv-ink-2); font-size: var(--asv-fs-sm); } dd { margin: 0; word-break: break-word; }
  `,
})
export class JobDetailDialog {
  readonly job = signal<PrintJob | null>(inject<PrintJob>(MAT_DIALOG_DATA));
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly bytes = formatBytes;
}

@Component({
  selector: 'app-jobs',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatSortModule, MatPaginatorModule, MatTooltipModule, StateView, AsvIcon, AsvChip, PageHead],
  template: `
    <div class="page">
      <asv-page-head title="Histórico de impressões" subtitle="Todos os trabalhos recebidos dos agentes, com filtros e ordenação." icon="history" />

      <form class="card filters" (ngSubmit)="apply()" aria-label="Filtros do histórico">
        <header>
          <asv-icon name="filter" /><h2>Filtros</h2>
          @if (activeFilters() > 0) { <asv-chip kind="info" [small]="true">{{ activeFilters() }} ativo{{ activeFilters() === 1 ? '' : 's' }}</asv-chip> }
          <span class="grow"></span>
          <button mat-button type="button" (click)="open.set(!open())" [attr.aria-expanded]="open()" aria-controls="filtros-corpo">
            {{ open() ? 'Recolher' : 'Mostrar' }} <asv-icon [name]="open() ? 'chevron-up' : 'chevron-down'" [size]="18" />
          </button>
        </header>
        @if (open()) {
          <div class="body" id="filtros-corpo">
            <div class="field-row">
              <mat-form-field appearance="outline"><mat-label>De</mat-label><asv-icon matIconPrefix name="calendar" [size]="18" /><input matInput type="date" name="from" [(ngModel)]="from" /></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Até</mat-label><asv-icon matIconPrefix name="calendar" [size]="18" /><input matInput type="date" name="to" [(ngModel)]="to" /></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Computador</mat-label><asv-icon matIconPrefix name="monitor" [size]="18" />
                <mat-select name="computerId" [(ngModel)]="computerId"><mat-option [value]="''">Todos</mat-option>@for (c of computers(); track c.id) { <mat-option [value]="c.id">{{ c.hostname }}</mat-option> }</mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Impressora</mat-label><asv-icon matIconPrefix name="printer" [size]="18" />
                <mat-select name="printerId" [(ngModel)]="printerId"><mat-option [value]="''">Todas</mat-option>@for (p of printers(); track p.id) { <mat-option [value]="p.id">{{ p.hostname }} / {{ p.name }}</mat-option> }</mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Utilizador Windows</mat-label><asv-icon matIconPrefix name="user" [size]="18" /><input matInput name="user" [(ngModel)]="user" /></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Nome do documento</mat-label><asv-icon matIconPrefix name="search" [size]="18" /><input matInput name="q" [(ngModel)]="q" /></mat-form-field>
            </div>
            @if (rangeInvalid()) { <p class="alert err" role="alert"><asv-icon name="alert" [size]="18" />A data inicial não pode ser posterior à data final.</p> }
            <div class="form-actions">
              <button mat-flat-button type="submit" [disabled]="rangeInvalid()"><asv-icon name="search" [size]="18" /> Aplicar filtros</button>
              <button mat-stroked-button type="button" (click)="clear()">Limpar</button>
            </div>
          </div>
        }
      </form>

      <app-state [loading]="loading()" [error]="error()" skeleton="table" [empty]="!!data() && data()!.items.length === 0" emptyText="Nenhum trabalho corresponde aos filtros."
                 emptyHint="Alargue o intervalo de datas ou retire alguns filtros." [emptyAction]="activeFilters() > 0 ? 'Limpar filtros' : ''" (action)="clear()" (retry)="load()">
        @if (data(); as page) {
          <div class="table-wrap">
            <table class="tbl" matSort [matSortActive]="sortBy" [matSortDirection]="sortDir" (matSortChange)="onSort($event)" aria-label="Trabalhos de impressão">
              <thead><tr>
                <th mat-sort-header="printedAt">Data e hora</th><th mat-sort-header="documentName">Documento</th><th mat-sort-header="computer">Computador</th><th mat-sort-header="printer">Impressora</th>
                <th>Utilizador</th><th mat-sort-header="pages" class="num" start="desc">Páginas</th><th class="num">Cópias</th><th><span class="cdk-visually-hidden">Ações</span></th>
              </tr></thead>
              <tbody>@for (j of page.items; track j.id) {
                <tr>
                  <td class="tnum">{{ dt(j.printedAt) }}</td>
                  <td><span class="cell-main"><span class="ellipsis" [title]="j.documentName">{{ j.documentName }}</span>@if (j.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</span></td>
                  <td>{{ j.hostname }}</td>
                  <td><span class="cell-main"><asv-icon name="printer" [size]="16" />{{ j.printerName }}</span></td>
                  <td>{{ d(j.windowsUser) }}</td>
                  <td class="num">{{ n(j.pages) }}</td><td class="num">{{ n(j.copies) }}</td>
                  <td><button mat-icon-button type="button" (click)="openDetail(j)" [attr.aria-label]="'Ver detalhe de ' + j.documentName" matTooltip="Ver detalhe"><asv-icon name="eye" [size]="18" /></button></td>
                </tr>
              }</tbody>
            </table>
          </div>
          <mat-paginator [length]="page.total" [pageSize]="page.pageSize" [pageIndex]="page.page - 1" [pageSizeOptions]="[10, 25, 50, 100]" (page)="onPage($event)" aria-label="Paginação do histórico" />
        }
      </app-state>
    </div>
  `,
  styles: `.grow { flex: 1; }`,
})
export class JobsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime;
  readonly open = signal(true);
  from = ''; to = ''; computerId = ''; printerId = ''; user = ''; q = '';
  sortBy = 'printedAt'; sortDir: 'asc' | 'desc' = 'desc';
  pageIndex = 1; pageSize = 25;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly data = signal<Paged<PrintJob> | null>(null);
  readonly computers = signal<ComputerRow[]>([]);
  readonly rangeInvalid = () => !!this.from && !!this.to && this.from > this.to;
  /** Número de filtros preenchidos (para o selo "N ativos" do cartão de filtros). */
  readonly activeFilters = () => [this.from, this.to, this.computerId, this.printerId, this.user.trim(), this.q.trim()].filter(Boolean).length;
  readonly printers = signal<PrinterRow[]>([]);

  ngOnInit(): void {
    void this.load();
    void Promise.all([this.api.computers(), this.api.printers()]).then(([c, p]) => { this.computers.set(c.items); this.printers.set(p.items); }).catch(() => undefined);
  }

  query(): JobQuery {
    return {
      from: this.from ? startOfDayIso(this.from) : undefined, to: this.to ? endOfDayIso(this.to) : undefined,
      computerId: this.computerId || undefined, printerId: this.printerId || undefined,
      user: this.user.trim() || undefined, q: this.q.trim() || undefined,
      sortBy: this.sortBy, sortDir: this.sortDir, page: this.pageIndex, pageSize: this.pageSize,
    };
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try { this.data.set(await this.api.jobs(this.query())); }
    catch (e) { this.error.set(errorMessage(e)); }
    finally { this.loading.set(false); }
  }

  apply(): void { this.pageIndex = 1; void this.load(); }
  clear(): void { this.from = this.to = this.computerId = this.printerId = this.user = this.q = ''; this.apply(); }
  onPage(e: PageEvent): void { this.pageIndex = e.pageIndex + 1; this.pageSize = e.pageSize; void this.load(); }
  onSort(s: Sort): void { this.sortBy = s.direction ? s.active : 'printedAt'; this.sortDir = s.direction === 'asc' ? 'asc' : 'desc'; this.pageIndex = 1; void this.load(); }
  openDetail(job: PrintJob): void { this.dialog.open(JobDetailDialog, { data: job, width: '560px' }); }
}
