import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService, errorMessage } from '../core/api.service';
import { AGENT_STATUS_LABEL, formatDateTime, formatNumber, pagesCell } from '../core/format';
import { ComputerRow } from '../core/models';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-computers',
  imports: [StateView],
  template: `
    <h1>Computadores monitorizados</h1>
    <app-state [loading]="loading()" [error]="error()" [empty]="items().length === 0" emptyText="Ainda não há computadores com agente registado." (retry)="load()">
      <div class="table-wrap"><table>
        <thead><tr><th>Computador</th><th>Agente</th><th>Última comunicação</th><th class="num">Impressoras</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th>Último trabalho</th></tr></thead>
        <tbody>@for (c of items(); track c.id) {
          <tr>
            <td>{{ c.hostname }} @if (c.synthetic) { <span class="badge demo">Exemplo</span> }</td>
            <td><span class="badge" [class.ok]="c.status === 'connected'" [class.warn]="c.status === 'inactive'" [class.off]="c.status === 'disabled' || c.status === 'none'">{{ label[c.status] }}</span></td>
            <td>{{ lastSeen(c) }}</td>
            <td class="num">{{ n(c.printers) }}</td><td class="num">{{ n(c.jobs) }}</td><td class="num">{{ pages(c) }}</td><td>{{ dt(c.lastJobAt) }}</td>
          </tr>
        }</tbody>
      </table></div>
    </app-state>
  `,
})
export class ComputersPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly dt = formatDateTime; readonly pages = pagesCell; readonly label = AGENT_STATUS_LABEL;
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly items = signal<ComputerRow[]>([]);
  ngOnInit(): void { void this.load(); }
  lastSeen(c: ComputerRow): string {
    const times = c.agents.map((a) => a.lastSeenAt).filter((t): t is string => !!t).sort();
    return formatDateTime(times.at(-1));
  }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { this.items.set((await this.api.computers()).items); } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
