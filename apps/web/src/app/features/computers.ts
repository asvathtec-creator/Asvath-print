import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, errorMessage } from '../core/api.service';
import { agentChip, formatDateTime, formatNumber, formatRelative, pagesCell } from '../core/format';
import { ComputerRow } from '../core/models';
import { AsvChip } from '../shared/chip';
import { AsvIcon } from '../shared/icon';
import { PageHead } from '../shared/page-head';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-computers',
  imports: [StateView, AsvChip, AsvIcon, PageHead, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <asv-page-head title="Computadores monitorizados" subtitle="Computadores com agente instalado e a sua atividade de impressão." icon="monitor" />
      <app-state [loading]="loading()" [error]="error()" skeleton="table" [empty]="items().length === 0" emptyText="Ainda não há computadores com agente registado."
                 emptyHint="Quando um agente comunicar pela primeira vez, o computador aparece aqui." (retry)="load()">
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>Computador</th><th>Agente</th><th>Última comunicação</th><th class="num">Impressoras</th><th class="num">Trabalhos</th><th class="num">Páginas</th><th>Último trabalho</th></tr></thead>
          <tbody>@for (c of items(); track c.id) {
            <tr>
              <td><span class="cell-main"><asv-icon name="monitor" [size]="16" />{{ c.hostname }}@if (c.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</span></td>
              <td>@if (chip(c); as st) { <asv-chip [kind]="st.kind" [icon]="st.icon">{{ st.label }}</asv-chip> }</td>
              <td class="tnum" [matTooltip]="dt(lastSeenIso(c))">{{ rel(lastSeenIso(c)) }}</td>
              <td class="num">{{ n(c.printers) }}</td><td class="num">{{ n(c.jobs) }}</td><td class="num">{{ pages(c) }}</td>
              <td class="tnum" [matTooltip]="dt(c.lastJobAt)">{{ rel(c.lastJobAt) }}</td>
            </tr>
          }</tbody>
        </table></div>
      </app-state>
    </div>
  `,
})
export class ComputersPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly dt = formatDateTime; readonly rel = (iso: string | null | undefined) => formatRelative(iso); readonly pages = pagesCell;
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly items = signal<ComputerRow[]>([]);
  ngOnInit(): void { void this.load(); }
  lastSeenIso(c: ComputerRow): string | undefined {
    return c.agents.map((a) => a.lastSeenAt).filter((t): t is string => !!t).sort().at(-1);
  }
  chip(c: ComputerRow) { return agentChip(c.status, this.lastSeenIso(c)); }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { this.items.set((await this.api.computers()).items); } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
