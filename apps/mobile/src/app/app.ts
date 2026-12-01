import { Component } from '@angular/core';
import { IonApp, IonRouterOutlet } from './core/ionic';

@Component({ selector: 'app-root', imports: [IonApp, IonRouterOutlet], template: '<ion-app><ion-router-outlet /></ion-app>' })
export class App {}
