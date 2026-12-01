import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonButton } from '../core/ionic';
import { ErrorKind } from '../core/api.service';
import { AsvIcon } from './icon';

/**
 * Estados de uma vista: a carregar (skeleton), erro (distingue "sem internet" de "servidor"), vazio e conteúdo.
 * Ilustrações SVG inline; alvos de toque ≥ 44 px.
 */
@Component({
  selector: 'asv-state',
  imports: [IonButton, AsvIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <div class="skel" role="status" aria-live="polite">
        <span class="sr-only">A carregar…</span>
        @switch (skeleton()) {
          @case ('cards') { <div class="cards">@for (i of [1, 2, 3, 4]; track i) { <div class="skeleton box"></div> }</div> }
          @default { @for (i of [1, 2, 3, 4, 5]; track i) { <div class="skeleton row"></div> } }
        }
      </div>
    } @else if (error()) {
      <div class="box" role="alert">
        <asv-icon [name]="kind() === 'offline' ? 'minus-circle' : 'alert'" [size]="36" class="ico err" />
        <h2>{{ kind() === 'offline' ? 'Sem ligação à internet' : kind() === 'server' ? 'Problema no servidor' : 'Não foi possível carregar' }}</h2>
        <p>{{ error() }}</p>
        <ion-button fill="outline" (click)="retry.emit()"><asv-icon name="refresh" [size]="18" slot="start" />Tentar de novo</ion-button>
      </div>
    } @else if (empty()) {
      <div class="box">
        <asv-icon name="inbox" [size]="36" class="ico" />
        <h2>{{ emptyText() }}</h2>
        @if (emptyHint()) { <p>{{ emptyHint() }}</p> }
      </div>
    } @else {
      <ng-content />
    }
  `,
  styles: `
    :host { display: block; }
    .box { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 40px 24px; text-align: center; color: var(--asv-ink-2); }
    .box h2 { font-size: 1rem; color: var(--asv-ink); margin: 0; } .box p { margin: 0; max-width: 34ch; }
    .ico { color: var(--asv-accent); } .ico.err { color: var(--asv-warn); }
    .skel { display: flex; flex-direction: column; gap: 8px; padding: 12px 16px; }
    .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .box.skeleton, .skeleton.box { height: 96px; padding: 0; } .skeleton.row { height: 64px; }
  `,
})
export class AsvState {
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly kind = input<ErrorKind>('unknown');
  readonly empty = input(false);
  readonly emptyText = input('Sem dados para mostrar.');
  readonly emptyHint = input('');
  readonly skeleton = input<'cards' | 'list'>('list');
  readonly retry = output<void>();
}
