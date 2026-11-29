import { Component, OnInit, inject, signal } from '@angular/core';
import { IonContent, IonHeader, IonItem, IonLabel, IonList, IonSegment, IonSegmentButton, IonTitle, IonToolbar, IonButton } from '@ionic/angular/standalone';
import { ApiService, errorMessage } from '../core/api.service';
import { AGENT_STATUS_LABEL, formatDateTime, formatNumber, pagesCell } from '../core/format';
import { Agent, ComputerRow, PrinterRow } from '../core/models';

@Component({
  selector: 'app-devices',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonSegment, IonSegmentButton, IonLabel, IonList, IonItem, IonButton],
  template: `
    <ion-header><ion-toolbar color="primary"><ion-title>Equipamentos</ion-title></ion-toolbar>
      <ion-toolbar><ion-segment [value]="tab()" (ionChange)="tab.set($any($event).detail.value)">
        <ion-segment-button value="computers"><ion-label>Computadores</ion-label></ion-segment-button>
        <ion-segment-button value="agents"><ion-label>Agentes</ion-label></ion-segment-button>
        <ion-segment-button value="printers"><ion-label>Impressoras</ion-label></ion-segment-button>
      </ion-segment></ion-toolbar>
    </ion-header>
    <ion-content>
      @if (loading()) { <div class="state" role="status">A carregar…</div> }
      @else if (error()) { <div class="state error" role="alert">{{ error() }}<br /><ion-button fill="outline" (click)="load()">Tentar de novo</ion-button></div> }
      @else {
        @switch (tab()) {
          @case ('computers') {
            @if (computers().length === 0) { <div class="state">Ainda não há computadores registados.</div> }
            <ion-list>@for (c of computers(); track c.id) {
              <ion-item><ion-label><h3>{{ c.hostname }} @if (c.synthetic) { <span class="badge-demo">Exemplo</span> }</h3>
                <p>Agente: {{ label[c.status] }} · Trabalhos: {{ n(c.jobs) }} · Páginas: {{ pages(c) }}</p><p>Último trabalho: {{ dt(c.lastJobAt) }}</p></ion-label></ion-item>
            }</ion-list>
          }
          @case ('agents') {
            @if (agents().length === 0) { <div class="state">Ainda não há agentes registados.</div> }
            <ion-list>@for (a of agents(); track a.id) {
              <ion-item><ion-label><h3>{{ a.hostname }} @if (a.synthetic) { <span class="badge-demo">Exemplo</span> }</h3>
                <p>{{ label[a.status] }} · Última comunicação: {{ dt(a.lastSeenAt) }}</p></ion-label></ion-item>
            }</ion-list>
          }
          @case ('printers') {
            @if (printers().length === 0) { <div class="state">Ainda não foi identificada nenhuma impressora.</div> }
            <ion-list>@for (p of printers(); track p.id) {
              <ion-item><ion-label><h3>{{ p.name }} @if (p.synthetic) { <span class="badge-demo">Exemplo</span> }</h3>
                <p>{{ p.hostname }} · Trabalhos: {{ n(p.jobs) }} · Páginas: {{ pages(p) }}</p></ion-label></ion-item>
            }</ion-list>
          }
        }
      }
    </ion-content>
  `,
})
export class DevicesPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly dt = formatDateTime; readonly pages = pagesCell; readonly label = AGENT_STATUS_LABEL;
  readonly tab = signal<'computers' | 'agents' | 'printers'>('computers');
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly computers = signal<ComputerRow[]>([]); readonly agents = signal<Agent[]>([]); readonly printers = signal<PrinterRow[]>([]);
  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try {
      const [c, a, p] = await Promise.all([this.api.computers(), this.api.agents(), this.api.printers()]);
      this.computers.set(c.items); this.agents.set(a.items); this.printers.set(p.items);
    } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
}
