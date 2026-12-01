import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService, ErrorKind, describeError } from '../core/api.service';
import { dash, formatBytes, formatDateTime, formatNumber, formatRelative } from '../core/format';
import {
  InfiniteScrollCustomEvent, IonButton, IonButtons, IonContent, IonHeader, IonInfiniteScroll, IonInfiniteScrollContent, IonItem, IonList, IonModal,
  IonSearchbar, IonSegment, IonSegmentButton, IonTitle, IonToolbar,
} from '../core/ionic';
import { PrintJob } from '../core/models';
import { AsvChip } from '../ui/chip';
import { AsvIcon } from '../ui/icon';
import { AsvState } from '../ui/state';
import { AppBar } from './header';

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
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonSearchbar, IonSegment, IonSegmentButton, IonList, IonItem, IonInfiniteScroll, IonInfiniteScrollContent, IonModal, IonButtons, IonButton, AsvIcon, AsvChip, AsvState, AppBar],
  template: `
    <ion-header>
      <app-bar title="Histórico" />
      <ion-toolbar class="light"><ion-searchbar placeholder="Pesquisar pelo nome do documento" [debounce]="400" (ionInput)="onSearch($event)" /></ion-toolbar>
      <ion-toolbar class="light">
        <ion-segment [value]="period()" (ionChange)="onPeriod($event)" aria-label="Período">
          <ion-segment-button value="all">Tudo</ion-segment-button>
          <ion-segment-button value="today">Hoje</ion-segment-button>
          <ion-segment-button value="7d">7 dias</ion-segment-button>
          <ion-segment-button value="30d">30 dias</ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <asv-state [loading]="loading() && items().length === 0" [error]="error()" [kind]="kind()" [empty]="!loading() && !error() && items().length === 0"
                 emptyText="Nenhum trabalho encontrado." emptyHint="Mude o período ou apague a pesquisa." (retry)="reload()">
        <p class="muted count">{{ n(total()) }} trabalho(s)</p>
        <ion-list lines="full">@for (j of items(); track j.id) {
          <ion-item button detail="true" (click)="selected.set(j)" [attr.aria-label]="'Ver detalhe de ' + j.documentName">
            <div class="row-item">
              <div class="title"><span class="t">{{ j.documentName }}</span>@if (j.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</div>
              <div class="meta"><span class="with-ico"><asv-icon name="printer" [size]="14" />{{ j.printerName }}</span><span>{{ j.hostname }}</span></div>
              <div class="meta tnum"><span>{{ rel(j.printedAt) }}</span><span>{{ n(j.pages) }} pág.</span></div>
            </div>
          </ion-item>
        }</ion-list>
        <ion-infinite-scroll [disabled]="items().length >= total()" (ionInfinite)="more($event)"><ion-infinite-scroll-content /></ion-infinite-scroll>
      </asv-state>
      <ion-modal [isOpen]="!!selected()" (didDismiss)="selected.set(null)">
        <ng-template>
          <ion-header><ion-toolbar><ion-title>Detalhe do trabalho</ion-title><ion-buttons slot="end"><ion-button (click)="selected.set(null)">Fechar</ion-button></ion-buttons></ion-toolbar></ion-header>
          <ion-content class="ion-padding">
            @if (selected(); as j) {
              <h2>{{ j.documentName }}</h2>
              <dl class="dl">
                <dt>Data e hora</dt><dd class="tnum">{{ dt(j.printedAt) }}</dd>
                <dt>Computador</dt><dd>{{ j.hostname }}</dd>
                <dt>Impressora</dt><dd>{{ j.printerName }}</dd>
                <dt>Utilizador Windows</dt><dd>{{ d(j.windowsUser) }}</dd>
                <dt>Páginas</dt><dd class="tnum">{{ n(j.pages) }}</dd>
                <dt>Cópias</dt><dd class="tnum">{{ n(j.copies) }}</dd>
                <dt>Tamanho</dt><dd class="tnum">{{ bytes(j.sizeBytes) }}</dd>
              </dl>
              @if (j.synthetic) { <p class="alert warn"><asv-icon name="flask" [size]="18" />Dados de exemplo (sintéticos) — não é uma impressão real</p> }
            }
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
  styles: `.count { padding: 8px 16px 0; margin: 0; font-size: .8125rem; } .alert { margin: 12px 0 0; }`,
})
export class HistoryPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly bytes = formatBytes;
  readonly rel = (iso: string) => formatRelative(iso);
  readonly items = signal<PrintJob[]>([]); readonly total = signal(0); readonly selected = signal<PrintJob | null>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly kind = signal<ErrorKind>('unknown');
  readonly period = signal<Period>('all');
  private q = ''; private page = 1;

  ngOnInit(): void { void this.reload(); }

  private fail(e: unknown): void { const info = describeError(e); this.error.set(info.message); this.kind.set(info.kind); }

  private async fetch(): Promise<void> {
    const r = await this.api.jobs({ q: this.q || undefined, from: fromFor(this.period()), page: this.page, pageSize: PAGE });
    this.items.update((cur) => (this.page === 1 ? r.items : [...cur, ...r.items]));
    this.total.set(r.total);
  }
  async reload(): Promise<void> {
    this.page = 1; this.loading.set(true); this.error.set(null);
    try { await this.fetch(); } catch (e) { this.items.set([]); this.fail(e); } finally { this.loading.set(false); }
  }
  async more(ev: InfiniteScrollCustomEvent): Promise<void> {
    this.page += 1;
    try { await this.fetch(); } catch (e) { this.page -= 1; this.fail(e); }
    await ev.target.complete();
  }
  onSearch(ev: Event): void { this.q = String((ev as CustomEvent).detail?.value ?? '').trim().slice(0, 200); void this.reload(); }
  onPeriod(ev: Event): void { this.period.set(String((ev as CustomEvent).detail?.value ?? 'all') as Period); void this.reload(); }
}
