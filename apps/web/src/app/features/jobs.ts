import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { ApiService, errorMessage } from '../core/api.service';
import { DASH, dash, endOfDayIso, formatBytes, formatDateTime, formatNumber, startOfDayIso } from '../core/format';
import { ComputerRow, JobQuery, Paged, PrintJob, PrinterRow } from '../core/models';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-job-detail',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Detalhe do trabalho</h2>
    <mat-dialog-content>
      @if (job(); as j) {
        <dl class="dl">
          <dt>Documento</dt><dd>{{ j.documentName }}</dd>
          <dt>Data e hora</dt><dd>{{ dt(j.printedAt) }}</dd>
          <dt>Computador</dt><dd>{{ j.hostname }}</dd>
          <dt>Impressora</dt><dd>{{ j.printerName }}</dd>
          <dt>Utilizador Windows</dt><dd>{{ d(j.windowsUser) }}</dd>
          <dt>Páginas</dt><dd>{{ n(j.pages) }}</dd>
          <dt>Cópias</dt><dd>{{ n(j.copies) }}</dd>
          <dt>Tamanho</dt><dd>{{ bytes(j.sizeBytes) }}</dd>
          <dt>Estado</dt><dd>{{ j.status === 'completed' ? 'Concluído' : j.status }}</dd>
          <dt>Recebido pelo servidor</dt><dd>{{ dt(j.receivedAt) }}</dd>
        </dl>
        @if (j.synthetic) { <p class="badge demo">Dados de exemplo (sintéticos) — não é uma impressão real</p> }
      }
    </mat-dialog-content>
    <mat-dialog-actions><button mat-button mat-dialog-close type="button">Fechar</button></mat-dialog-actions>
  `,
  styles: `.dl { display: grid; grid-template-columns: 11rem 1fr; gap: 6px 12px; margin: 0; } dt { color: var(--asv-muted); } dd { margin: 0; word-break: break-word; }`,
})
export class JobDetailDialog {
  readonly job = signal<PrintJob | null>(inject<PrintJob>(MAT_DIALOG_DATA));
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly bytes = formatBytes;
}

@Component({
  selector: 'app-jobs',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatTableModule, MatSortModule, MatPaginatorModule, StateView],
  template: `
    <h1>Histórico de impressões</h1>
    <form class="toolbar-row" (ngSubmit)="apply()" aria-label="Filtros do histórico">
      <mat-form-field appearance="outline"><mat-label>De</mat-label><input matInput type="date" name="from" [(ngModel)]="from" /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Até</mat-label><input matInput type="date" name="to" [(ngModel)]="to" /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Computador</mat-label>
        <mat-select name="computerId" [(ngModel)]="computerId"><mat-option [value]="''">Todos</mat-option>@for (c of computers(); track c.id) { <mat-option [value]="c.id">{{ c.hostname }}</mat-option> }</mat-select></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Impressora</mat-label>
        <mat-select name="printerId" [(ngModel)]="printerId"><mat-option [value]="''">Todas</mat-option>@for (p of printers(); track p.id) { <mat-option [value]="p.id">{{ p.hostname }} / {{ p.name }}</mat-option> }</mat-select></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Utilizador Windows</mat-label><input matInput name="user" [(ngModel)]="user" /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Nome do documento</mat-label><input matInput name="q" [(ngModel)]="q" /></mat-form-field>
      <button mat-flat-button type="submit">Aplicar filtros</button>
      <button mat-button type="button" (click)="clear()">Limpar</button>
    </form>
    <app-state [loading]="loading()" [error]="error()" [empty]="!!data() && data()!.items.length === 0" emptyText="Nenhum trabalho corresponde aos filtros." (retry)="load()">
      @if (data(); as page) {
        <div class="table-wrap">
          <table mat-table [dataSource]="page.items" matSort [matSortActive]="sortBy" [matSortDirection]="sortDir" (matSortChange)="onSort($event)" aria-label="Trabalhos de impressão">
            <ng-container matColumnDef="printedAt"><th mat-header-cell *matHeaderCellDef mat-sort-header="printedAt">Data e hora</th><td mat-cell *matCellDef="let j">{{ dt(j.printedAt) }}</td></ng-container>
            <ng-container matColumnDef="documentName"><th mat-header-cell *matHeaderCellDef mat-sort-header="documentName">Documento</th><td mat-cell *matCellDef="let j">{{ j.documentName }} @if (j.synthetic) { <span class="badge demo">Exemplo</span> }</td></ng-container>
            <ng-container matColumnDef="computer"><th mat-header-cell *matHeaderCellDef mat-sort-header="computer">Computador</th><td mat-cell *matCellDef="let j">{{ j.hostname }}</td></ng-container>
            <ng-container matColumnDef="printer"><th mat-header-cell *matHeaderCellDef mat-sort-header="printer">Impressora</th><td mat-cell *matCellDef="let j">{{ j.printerName }}</td></ng-container>
            <ng-container matColumnDef="windowsUser"><th mat-header-cell *matHeaderCellDef>Utilizador</th><td mat-cell *matCellDef="let j">{{ d(j.windowsUser) }}</td></ng-container>
            <ng-container matColumnDef="pages"><th mat-header-cell *matHeaderCellDef mat-sort-header="pages" class="num">Páginas</th><td mat-cell *matCellDef="let j" class="num">{{ n(j.pages) }}</td></ng-container>
            <ng-container matColumnDef="copies"><th mat-header-cell *matHeaderCellDef class="num">Cópias</th><td mat-cell *matCellDef="let j" class="num">{{ n(j.copies) }}</td></ng-container>
            <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef><span class="cdk-visually-hidden">Ações</span></th><td mat-cell *matCellDef="let j"><button mat-button type="button" (click)="open(j)">Detalhe</button></td></ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
        </div>
        <mat-paginator [length]="page.total" [pageSize]="page.pageSize" [pageIndex]="page.page - 1" [pageSizeOptions]="[10, 25, 50, 100]" (page)="onPage($event)" aria-label="Paginação do histórico" />
      }
    </app-state>
  `,
})
export class JobsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly DASH = DASH;
  readonly columns = ['printedAt', 'documentName', 'computer', 'printer', 'windowsUser', 'pages', 'copies', 'actions'];
  from = ''; to = ''; computerId = ''; printerId = ''; user = ''; q = '';
  sortBy = 'printedAt'; sortDir: 'asc' | 'desc' = 'desc';
  pageIndex = 1; pageSize = 25;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly data = signal<Paged<PrintJob> | null>(null);
  readonly computers = signal<ComputerRow[]>([]);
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
  open(job: PrintJob): void { this.dialog.open(JobDetailDialog, { data: job, width: '560px' }); }
}
