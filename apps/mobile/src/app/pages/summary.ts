import { Component, OnInit, inject, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonItem, IonLabel, IonList, IonRefresher, IonRefresherContent, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { DASH, dash, formatDateTime, formatNumber, pagesNote } from '../core/format';
import { Summary } from '../core/models';

@Component({
  selector: 'app-summary',
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonRefresher, IonRefresherContent, IonList, IonItem, IonLabel],
  template: `
    <ion-header><ion-toolbar color="primary">
      <ion-title>Resumo @if (demo()) { <span class="badge-demo">Dados de exemplo</span> }</ion-title>
      <ion-buttons slot="end"><ion-button (click)="auth.logout()">Sair</ion-button></ion-buttons>
    </ion-toolbar></ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)"><ion-refresher-content /></ion-refresher>
      @if (loading()) { <div class="state" role="status">A carregar…</div> }
      @else if (error()) { <div class="state error" role="alert">{{ error() }}<br /><ion-button fill="outline" (click)="load()">Tentar de novo</ion-button></div> }
      @else if (summary(); as s) {
        <div class="kpis">
          <div class="kpi"><div class="value">{{ n(s.jobs) }}</div><div class="label">Trabalhos</div></div>
          <div class="kpi"><div class="value">{{ s.jobsWithPages === 0 ? DASH : n(s.pages) }}</div><div class="label">Páginas (onde existem)</div></div>
          <div class="kpi"><div class="value">{{ n(s.activeComputers) }}</div><div class="label">Computadores ativos</div></div>
          <div class="kpi"><div class="value">{{ n(s.printers) }}</div><div class="label">Impressoras</div></div>
        </div>
        @if (note(s.jobsWithoutPages)) { <p class="note">{{ note(s.jobsWithoutPages) }}</p> }
        <h3 style="padding:0 12px">Atividade recente</h3>
        @if (s.recent.length === 0) { <div class="state">Ainda não há trabalhos registados.</div> }
        @else {
          <ion-list>@for (j of s.recent; track j.id) {
            <ion-item><ion-label>
              <h3>{{ j.documentName }} @if (j.synthetic) { <span class="badge-demo">Exemplo</span> }</h3>
              <p>{{ j.hostname }} · {{ j.printerName }}</p>
              <p>{{ dt(j.printedAt) }} · Utilizador: {{ d(j.windowsUser) }} · Páginas: {{ n(j.pages) }}</p>
            </ion-label></ion-item>
          }</ion-list>
        }
      }
    </ion-content>
  `,
})
export class SummaryPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly DASH = DASH; readonly n = formatNumber; readonly d = dash; readonly dt = formatDateTime; readonly note = pagesNote;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly summary = signal<Summary | null>(null); readonly demo = signal(false);

  ngOnInit(): void { void this.load(); }
  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try {
      const [s, m] = await Promise.all([this.api.summary(), this.api.meta()]);
      this.summary.set(s); this.demo.set(m.demoData);
    } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }
  async refresh(ev: Event): Promise<void> { await this.load(); (ev as CustomEvent & { target: { complete(): void } }).target.complete(); }
}
