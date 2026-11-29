import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService, errorMessage } from '../core/api.service';
import { AGENT_STATUS_LABEL, dash, formatDateTime } from '../core/format';
import { Agent } from '../core/models';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-agents',
  imports: [StateView],
  template: `
    <h1>Estado dos agentes</h1>
    <p class="muted">Um agente sem comunicar há mais de {{ minutes() }} minutos aparece como inativo.</p>
    <app-state [loading]="loading()" [error]="error()" [empty]="items().length === 0" emptyText="Ainda não há agentes registados." (retry)="load()">
      <div class="table-wrap"><table>
        <thead><tr><th>Agente</th><th>Computador</th><th>Estado</th><th>Última comunicação</th><th>Versão</th></tr></thead>
        <tbody>@for (a of items(); track a.id) {
          <tr>
            <td>{{ a.name }}</td><td>{{ a.hostname }} @if (a.synthetic) { <span class="badge demo">Exemplo</span> }</td>
            <td><span class="badge" [class.ok]="a.status === 'connected'" [class.warn]="a.status === 'inactive'" [class.off]="a.status === 'disabled'">{{ label[a.status] }}</span></td>
            <td>{{ dt(a.lastSeenAt) }}</td><td>{{ d(a.version) }}</td>
          </tr>
        }</tbody>
      </table></div>
    </app-state>
  `,
})
export class AgentsPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly dt = formatDateTime; readonly d = dash; readonly label = AGENT_STATUS_LABEL;
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly items = signal<Agent[]>([]); readonly minutes = signal(5);
  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { const r = await this.api.agents(); this.items.set(r.items); this.minutes.set(Math.round(r.inactiveAfterSeconds / 60)); }
    catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
