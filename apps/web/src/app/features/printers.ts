import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, errorMessage } from '../core/api.service';
import { formatDateTime, formatNumber, formatRelative, pagesCell, pagesNote } from '../core/format';
import { PrinterRow } from '../core/models';
import { AsvChip } from '../shared/chip';
import { AsvIcon } from '../shared/icon';
import { PageHead } from '../shared/page-head';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-printers',
  imports: [StateView, AsvChip, AsvIcon, PageHead, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <asv-page-head title="Impressoras identificadas" subtitle="Impressoras vistas pelos agentes, por computador." icon="printer" />
      <app-state [loading]="loading()" [error]="error()" skeleton="table" [empty]="items().length === 0" emptyText="Ainda não foi identificada nenhuma impressora."
                 emptyHint="As impressoras aparecem quando um agente regista o primeiro trabalho." (retry)="load()">
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>Impressora</th><th>Computador</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th>Último trabalho</th></tr></thead>
          <tbody>@for (p of items(); track p.id) {
            <tr>
              <td><span class="cell-main"><asv-icon name="printer" [size]="16" />{{ p.name }}@if (p.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</span></td>
              <td>{{ p.hostname }}</td>
              <td class="num">{{ n(p.jobs) }}</td>
              <td class="num">{{ pages(p) }}@if (p.jobsWithoutPages > 0 && p.jobs !== p.jobsWithoutPages) { <span class="muted" [matTooltip]="note(p.jobsWithoutPages)" [attr.aria-label]="note(p.jobsWithoutPages)"> *</span> }</td>
              <td class="tnum" [matTooltip]="dt(p.lastJobAt)">{{ rel(p.lastJobAt) }}</td>
            </tr>
          }</tbody>
        </table></div>
        <p class="hint"><asv-icon name="info" [size]="16" />* Há trabalhos sem número de páginas; a soma refere-se só aos que o indicam.</p>
      </app-state>
    </div>
  `,
})
export class PrintersPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly dt = formatDateTime; readonly rel = (iso: string | null | undefined) => formatRelative(iso); readonly pages = pagesCell; readonly note = pagesNote;
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly items = signal<PrinterRow[]>([]);
  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { this.items.set((await this.api.printers()).items); } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
