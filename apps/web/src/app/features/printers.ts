import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService, errorMessage } from '../core/api.service';
import { formatDateTime, formatNumber, pagesCell, pagesNote } from '../core/format';
import { PrinterRow } from '../core/models';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-printers',
  imports: [StateView],
  template: `
    <h1>Impressoras identificadas</h1>
    <app-state [loading]="loading()" [error]="error()" [empty]="items().length === 0" emptyText="Ainda não foi identificada nenhuma impressora." (retry)="load()">
      <div class="table-wrap"><table>
        <thead><tr><th>Impressora</th><th>Computador</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th>Último trabalho</th></tr></thead>
        <tbody>@for (p of items(); track p.id) {
          <tr>
            <td>{{ p.name }} @if (p.synthetic) { <span class="badge demo">Exemplo</span> }</td><td>{{ p.hostname }}</td>
            <td class="num">{{ n(p.jobs) }}</td>
            <td class="num">{{ pages(p) }} @if (p.jobsWithoutPages > 0 && p.jobs !== p.jobsWithoutPages) { <span class="muted" [title]="note(p.jobsWithoutPages)">*</span> }</td>
            <td>{{ dt(p.lastJobAt) }}</td>
          </tr>
        }</tbody>
      </table></div>
      <p class="muted">* Há trabalhos sem número de páginas; a soma refere-se só aos que o indicam.</p>
    </app-state>
  `,
})
export class PrintersPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly dt = formatDateTime; readonly pages = pagesCell; readonly note = pagesNote;
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly items = signal<PrinterRow[]>([]);
  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { this.items.set((await this.api.printers()).items); } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
