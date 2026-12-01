import { Component, OnInit, inject } from '@angular/core';
import { MetaService } from '../core/meta.service';
import { IonLabel, IonTabBar, IonTabButton, IonTabs } from '../core/ionic';
import { AsvIcon } from '../ui/icon';

@Component({
  selector: 'app-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonLabel, AsvIcon],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="resumo" aria-label="Resumo"><asv-icon name="dashboard" /><ion-label>Resumo</ion-label></ion-tab-button>
        <ion-tab-button tab="historico" aria-label="Histórico"><asv-icon name="history" /><ion-label>Histórico</ion-label></ion-tab-button>
        <ion-tab-button tab="equipamentos" aria-label="Equipamentos"><asv-icon name="monitor" /><ion-label>Equipamentos</ion-label></ion-tab-button>
        <ion-tab-button tab="conta" aria-label="Conta"><asv-icon name="user" /><ion-label>Conta</ion-label></ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage implements OnInit {
  private readonly meta = inject(MetaService);
  ngOnInit(): void { void this.meta.refresh(); }
}
