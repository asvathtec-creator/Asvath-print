import { Component, inject, input } from '@angular/core';
import { MetaService } from '../core/meta.service';
import { IonTitle, IonToolbar } from '../core/ionic';
import { AsvChip } from '../ui/chip';
import { AsvLogo } from '../ui/logo';

/** Barra de topo comum: logótipo, título do ecrã e selo "Dados de exemplo" quando aplicável. */
@Component({
  selector: 'app-bar',
  imports: [IonToolbar, IonTitle, AsvLogo, AsvChip],
  template: `
    <ion-toolbar>
      <div class="bar">
        <asv-logo [size]="28" class="on-dark" />
        <ion-title>{{ title() }}</ion-title>
        @if (meta.demoData()) { <asv-chip kind="warn" icon="flask" [small]="true">Dados de exemplo</asv-chip> }
      </div>
    </ion-toolbar>
  `,
  styles: `.bar { display: flex; align-items: center; gap: 8px; padding: 0 16px; } ion-title { padding: 0; flex: 1; }`,
})
export class AppBar {
  readonly title = input.required<string>();
  readonly meta = inject(MetaService);
}
