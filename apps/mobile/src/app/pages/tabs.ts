import { Component } from '@angular/core';
import { IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular/standalone';

@Component({
  selector: 'app-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonLabel],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="resumo"><ion-label>Resumo</ion-label></ion-tab-button>
        <ion-tab-button tab="historico"><ion-label>Histórico</ion-label></ion-tab-button>
        <ion-tab-button tab="equipamentos"><ion-label>Equipamentos</ion-label></ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {}
