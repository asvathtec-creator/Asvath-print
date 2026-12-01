import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService, ErrorKind, describeError } from '../core/api.service';
import { dash, formatDateTime, formatNumber, formatRelative, pagesNote, pagesTotal } from '../core/format';
import { IonContent, IonHeader, IonItem, IonList, IonRefresher, IonRefresherContent, RefresherCustomEvent } from '../core/ionic';
import { Summary } from '../core/models';
import { AsvChip } from '../ui/chip';
import { AsvIcon } from '../ui/icon';
import { AsvState } from '../ui/state';
import { AppBar } from './header';

@Component({
  selector: 'app-summary',
  imports: [IonHeader, IonContent, IonRefresher, IonRefresherContent, IonList, IonItem, AsvIcon, AsvChip, AsvState, AppBar],
  template: `
    <ion-header><app-bar title="Resumo" /></ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)"><ion-refresher-content /></ion-refresher>
      <asv-state [loading]="loading()" [error]="error()" [kind]="kind()" skeleton="cards" (retry)="load()">
        @if (summary(); as s) {
          <div class="cards">
            <div class="card kpi"><div class="top"><asv-icon name="file" [size]="16" />Trabalhos</div><div class="value">{{ n(s.jobs) }}</div></div>
            <div class="card kpi">
              <div class="top"><asv-icon name="layers" [size]="16" />Páginas</div><div class="value" data-testid="pages">{{ total(s) }}</div>
              @if (note(s.jobsWithoutPages)) { <div class="note"><asv-icon name="alert" [size]="12" />{{ note(s.jobsWithoutPages) }}</div> }
            </div>
            <div class="card kpi"><div class="top"><asv-icon name="monitor" [size]="16" />Computadores ativos</div><div class="value">{{ n(s.activeComputers) }}</div></div>
            <div class="card kpi"><div class="top"><asv-icon name="printer" [size]="16" />Impressoras</div><div class="value">{{ n(s.printers) }}</div></div>
          </div>
          <div class="section-h"><asv-icon name="history" [size]="20" /><h2>Atividade recente</h2></div>
          @if (s.recent.length === 0) { <p class="alert info"><asv-icon name="info" [size]="18" />Ainda não há trabalhos registados.</p> }
          @else {
            <ion-list lines="full">@for (j of s.recent; track j.id) {
              <ion-item>
                <div class="row-item">
                  <div class="title"><span class="t">{{ j.documentName }}</span>@if (j.synthetic) { <asv-chip kind="warn" icon="flask" [small]="true">Exemplo</asv-chip> }</div>
                  <div class="meta"><span class="with-ico"><asv-icon name="printer" [size]="14" />{{ j.printerName }}</span><span>{{ j.hostname }}</span></div>
                  <div class="meta tnum"><span>{{ rel(j.printedAt) }}</span><span>{{ d(j.windowsUser) }}</span><span>{{ n(j.pages) }} pág.</span></div>
                </div>
              </ion-item>
            }</ion-list>
          }
        }
      </asv-state>
    </ion-content>
  `,
})
export class SummaryPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly note = pagesNote; readonly total = pagesTotal;
  readonly rel = (iso: string) => formatRelative(iso);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly kind = signal<ErrorKind>('unknown');
  readonly summary = signal<Summary | null>(null);

  ngOnInit(): void { void this.load(); }

  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try {
      this.summary.set(await this.api.summary());
    } catch (e) {
      const info = describeError(e); this.error.set(info.message); this.kind.set(info.kind);
    } finally { this.loading.set(false); }
  }

  async refresh(ev: RefresherCustomEvent): Promise<void> { await this.load(); await ev.target.complete(); }
}
