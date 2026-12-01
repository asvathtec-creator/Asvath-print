// ÚNICO ponto de importação do Ionic. Ionic 9: o caminho por omissão (standalone) é "@ionic/angular"
// (no Ionic 8 era "@ionic/angular/standalone"). Se a versão instalada for outra, muda-se só este ficheiro.
// Os tipos são reexportados com "export type" (o projeto usa isolatedModules).
export type { InfiniteScrollCustomEvent, RefresherCustomEvent } from '@ionic/angular';
export {
  IonApp, IonButton, IonButtons, IonContent, IonHeader, IonInfiniteScroll, IonInfiniteScrollContent, IonInput, IonItem,
  IonLabel, IonList, IonModal, IonRefresher, IonRefresherContent, IonRouterOutlet, IonSearchbar, IonSegment, IonSegmentButton, IonTabBar,
  IonTabButton, IonTabs, IonTitle, IonToolbar, IonicRouteStrategy, provideIonicAngular,
} from '@ionic/angular';
