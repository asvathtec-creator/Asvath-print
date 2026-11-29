import { Component, OnInit, inject, signal } from '@angular/core';
import {
  InfiniteScrollCustomEvent, IonContent, IonHeader, IonInfiniteScroll, IonInfiniteScrollContent, IonItem, IonLabel, IonList, IonModal,
  IonButton, IonButtons, IonSearchbar, IonSegment, IonSegmentButton, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { ApiService, errorMessage } from '../core/api.service';
import { dash, formatBytes, formatDateTime, formatNumber } from '../core/format';
import { PrintJob } from '../core/models';

type Period = 'all' | 'today' | '7d' | '30d';
const PAGE = 20;

function fromFor(period: Period): string | undefined {
  if (period === 'all') return undefined;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (period === '7d') d.setDate(d.getDate() - 6);
  if (period === '30d') d.setDate(d.getDate() - 29);
  return d.toISOString();
}

@Component({
  selector: 'app-history',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonSearchbar, IonSegment, IonSegmentButton, IonLabel, IonList, IonItem, IonInfiniteScroll, IonInfiniteScrollContent, IonModal, IonButtons, IonButton],
  template: `
    <ion-header><ion-toolbar color="primary"><ion-title>Histórico</ion-title></ion-toolbar>
      <ion-toolbar>
        <ion-searchbar placeholder="Nome do documento" [debounce]="400" (ionInput)="onSearch($event)" />
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="period()" (ionChange)="onPeriod($event)">
          <ion-segment-button value="all"><ion-label>Tudo</ion-label></ion-segment-button>
          <ion-segment-button value="today"><ion-label>Hoje</ion-label></ion-segment-button>
          <ion-segment-button value="7d"><ion-label>7 dias</ion-label></ion-segment-button>
          <ion-segment-button value="30d"><ion-label>30 dias</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (error()) { <div class="state error" role="alert">{{ error() }}<br /><ion-button fill="outline" (click)="reload()">Tentar de novo</ion-button></div> }
      @else if (loading() && items().length === 0) { <div class="state" role="status">A carregar…</div> }
      @else if (items().length === 0) { <div class="state">Nenhum trabalho encontrado.</div> }
      @else {
        <p class="muted" style="padding:0 16px">{{ n(total()) }} trabalho(s)</p>
        <ion-list>@for (j of items(); track j.id) {
          <ion-item button detail (click)="selected.set(j)"><ion-label>
            <h3>{{ j.documentName }} @if (j.synthetic) { <span class="badge-demo">Exemplo</span> }</h3>
            <p>{{ j.hostname }} · {{ j.printerName }}</p><p>{{ dt(j.printedAt) }}</p>
          </ion-label></ion-item>
        }</ion-list>
        <ion-infinite-scroll [disabled]="items().length >= total()" (ionInfinite)="more($event)"><ion-infinite-scroll-content /></ion-infinite-scroll>
      }
      <ion-modal [isOpen]="!!selected()" (didDismiss)="selected.set(null)">
        <ng-template>
          <ion-header><ion-toolbar><ion-title>Detalhe</ion-title><ion-buttons slot="end"><ion-button (click)="selected.set(null)">Fechar</ion-button></ion-buttons></ion-toolbar></ion-header>
          <ion-content class="ion-padding">
            @if (selected(); as j) {
              <p><strong>{{ j.documentName }}</strong></p>
              <p>Data e hora: {{ dt(j.printedAt) }}</p><p>Computador: {{ j.hostname }}</p><p>Impressora: {{ j.printerName }}</p>
              <p>Utilizador Windows: {{ d(j.windowsUser) }}</p><p>Páginas: {{ n(j.pages) }}</p><p>Cópias: {{ n(j.copies) }}</p><p>Tamanho: {{ bytes(j.sizeBytes) }}</p>
              @if (j.synthetic) { <p class="badge-demo">Dados de exemplo (sintéticos)</p> }
            }
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
})
export class HistoryPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly bytes = formatBytes;
  readonly items = signal<PrintJob[]>([]); readonly total = signal(0); readonly selected = signal<PrintJob | null>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly period = signal<Period>('all');
  private q = ''; private page = 1;

  ngOnInit(): void { void this.reload(); }

  private async fetch(): Promise<void> {
    const r = await this.api.jobs({ q: this.q || undefined, from: fromFor(this.period()), page: this.page, pageSize: PAGE });
    this.items.update((cur) => (this.page === 1 ? r.items : [...cur, ...r.items]));
    this.total.set(r.total);
  }
  async reload(): Promise<void> {
    this.page = 1; this.loading.set(true); this.error.set(null);
    try { await this.fetch(); } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
  async more(ev: InfiniteScrollCustomEvent): Promise<void> {
    this.page += 1;
    try { await this.fetch(); } catch (e) { this.page -= 1; this.error.set(errorMessage(e)); }
    await ev.target.complete();
  }
  onSearch(ev: Event): void { this.q = String((ev as CustomEvent).detail?.value ?? '').trim().slice(0, 200); void this.reload(); }
  onPeriod(ev: Event): void { this.period.set(String((ev as CustomEvent).detail?.value ?? 'all') as Period); void this.reload(); }
}
