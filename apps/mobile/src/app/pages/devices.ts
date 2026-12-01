import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService, ErrorKind, describeError } from '../core/api.service';
import { agentChip, formatNumber, formatRelative, pagesCell } from '../core/format';
import { IonContent, IonHeader, IonItem, IonList, IonRefresher, IonRefresherContent, IonSegment, IonSegmentButton, IonToolbar, RefresherCustomEvent } from '../core/ionic';
import { Agent, ComputerRow, PrinterRow } from '../core/models';
import { AsvChip } from '../ui/chip';
import { AsvIcon } from '../ui/icon';
import { AsvState } from '../ui/state';
import { AppBar } from './header';

type Tab = 'computers' | 'agents' | 'printers';

@Component({
  selector: 'app-devices',
  imports: [IonHeader, IonToolbar, IonContent, IonSegment, IonSegmentButton, IonList, IonItem, IonRefresher, IonRefresherContent, AsvChip, AsvIcon, AsvState, AppBar],
  template: `
    <ion-header>
      <app-bar title="Equipamentos" />
      <ion-toolbar class="light">
        <ion-segment [value]="tab()" (ionChange)="onTab($event)" aria-label="Tipo de equipamento">
          <ion-segment-button value="computers">Computadores</ion-segment-button>
          <ion-segment-button value="agents">Agentes</ion-segment-button>
          <ion-segment-button value="printers">Impressoras</ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)"><ion-refresher-content /></ion-refresher>
      <asv-state [loading]="loading()" [error]="error()" [kind]="kind()" [empty]="isEmpty()" [emptyText]="emptyText()" (retry)="load()">
        @switch (tab()) {
          @case ('computers') {
            <ion-list lines="full">@for (c of computers(); track c.id) {
              <ion-item><div class="row-item">
                <div class="title"><asv-icon name="monitor" [size]="16" /><span class="t">{{ c.hostname }}</span>@if (c.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</div>
                <div class="meta">@if (compChip(c); as st) { <asv-chip [kind]="st.kind" [icon]="st.icon" [small]="true">{{ st.label }}</asv-chip> }<span>Último trabalho: {{ rel(c.lastJobAt) }}</span></div>
                <div class="meta tnum"><span>{{ n(c.jobs) }} trabalhos</span><span>{{ pages(c) }} pág.</span><span>{{ n(c.printers) }} impressora(s)</span></div>
              </div></ion-item>
            }</ion-list>
          }
          @case ('agents') {
            <ion-list lines="full">@for (a of agents(); track a.id) {
              <ion-item><div class="row-item">
                <div class="title"><asv-icon name="activity" [size]="16" /><span class="t">{{ a.hostname }}</span>@if (a.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</div>
                <div class="meta">@if (agChip(a); as st) { <asv-chip [kind]="st.kind" [icon]="st.icon" [small]="true">{{ st.label }}</asv-chip> }<span>Última comunicação: {{ rel(a.lastSeenAt) }}</span></div>
              </div></ion-item>
            }</ion-list>
          }
          @case ('printers') {
            <ion-list lines="full">@for (p of printers(); track p.id) {
              <ion-item><div class="row-item">
                <div class="title"><asv-icon name="printer" [size]="16" /><span class="t">{{ p.name }}</span>@if (p.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</div>
                <div class="meta"><span>{{ p.hostname }}</span></div>
                <div class="meta tnum"><span>{{ n(p.jobs) }} trabalhos</span><span>{{ pages(p) }} pág.</span><span>Último: {{ rel(p.lastJobAt) }}</span></div>
              </div></ion-item>
            }</ion-list>
          }
        }
      </asv-state>
    </ion-content>
  `,
})
export class DevicesPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly pages = pagesCell; readonly rel = (iso: string | null | undefined) => formatRelative(iso);
  readonly tab = signal<Tab>('computers');
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly kind = signal<ErrorKind>('unknown');
  readonly computers = signal<ComputerRow[]>([]); readonly agents = signal<Agent[]>([]); readonly printers = signal<PrinterRow[]>([]);

  readonly agChip = (a: Agent) => agentChip(a.status, a.lastSeenAt);
  compChip(c: ComputerRow) {
    const seen = c.agents.map((a) => a.lastSeenAt).filter((t): t is string => !!t).sort().at(-1);
    return agentChip(c.status, seen);
  }
  readonly isEmpty = () => !this.loading() && !this.error() && (this.tab() === 'computers' ? this.computers() : this.tab() === 'agents' ? this.agents() : this.printers()).length === 0;
  readonly emptyText = () => (this.tab() === 'computers' ? 'Ainda não há computadores registados.' : this.tab() === 'agents' ? 'Ainda não há agentes registados.' : 'Ainda não foi identificada nenhuma impressora.');

  ngOnInit(): void { void this.load(); }
  onTab(ev: Event): void { this.tab.set(String((ev as CustomEvent).detail?.value ?? 'computers') as Tab); }

  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try {
      const [c, a, p] = await Promise.all([this.api.computers(), this.api.agents(), this.api.printers()]);
      this.computers.set(c.items); this.agents.set(a.items); this.printers.set(p.items);
    } catch (e) { const info = describeError(e); this.error.set(info.message); this.kind.set(info.kind); } finally { this.loading.set(false); }
  }
  async refresh(ev: RefresherCustomEvent): Promise<void> { await this.load(); await ev.target.complete(); }
}
