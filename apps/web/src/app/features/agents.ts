import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, errorMessage } from '../core/api.service';
import { agentChip, dash, formatDateTime, formatRelative } from '../core/format';
import { Agent } from '../core/models';
import { AsvChip } from '../shared/chip';
import { AsvIcon } from '../shared/icon';
import { PageHead } from '../shared/page-head';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-agents',
  imports: [StateView, AsvChip, AsvIcon, PageHead, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <asv-page-head title="Estado dos agentes" icon="activity"
        [subtitle]="'Um agente sem comunicar há mais de ' + minutes() + ' minutos aparece como inativo; sem nenhuma comunicação, como «nunca comunicou».'" />
      <app-state [loading]="loading()" [error]="error()" skeleton="table" [empty]="items().length === 0" emptyText="Ainda não há agentes registados."
                 emptyHint="Instale o agente num computador e registe-o para o ver aqui." (retry)="load()">
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>Agente</th><th>Computador</th><th>Estado</th><th>Última comunicação</th><th>Versão</th></tr></thead>
          <tbody>@for (a of items(); track a.id) {
            <tr>
              <td><span class="cell-main"><asv-icon name="activity" [size]="16" />{{ a.name }}</span></td>
              <td><span class="cell-main">{{ a.hostname }}@if (a.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</span></td>
              <td>@if (chip(a); as st) { <asv-chip [kind]="st.kind" [icon]="st.icon">{{ st.label }}</asv-chip> }</td>
              <td class="tnum" [matTooltip]="dt(a.lastSeenAt)">{{ rel(a.lastSeenAt) }}</td>
              <td class="tnum">{{ d(a.version) }}</td>
            </tr>
          }</tbody>
        </table></div>
      </app-state>
    </div>
  `,
})
export class AgentsPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly dt = formatDateTime; readonly d = dash; readonly rel = (iso: string | null | undefined) => formatRelative(iso);
  readonly chip = (a: Agent) => agentChip(a.status, a.lastSeenAt);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly items = signal<Agent[]>([]); readonly minutes = signal(5);
  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { const r = await this.api.agents(); this.items.set(r.items); this.minutes.set(Math.round(r.inactiveAfterSeconds / 60)); }
    catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
