import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AsvIcon } from './icon';
import { IconName } from './icons';

/** Cabeçalho de página: ícone, título (h1), subtítulo e zona de ações (conteúdo projetado). */
@Component({
  selector: 'asv-page-head',
  imports: [AsvIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <span class="tile"><asv-icon [name]="icon()" [size]="22" /></span>
      <div class="titles">
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p class="muted">{{ subtitle() }}</p> }
      </div>
      <div class="actions"><ng-content /></div>
    </header>`,
  styles: `.tile { display: inline-grid; place-items: center; width: 44px; height: 44px; border-radius: 10px; background: var(--asv-ice); color: var(--asv-accent); flex: none; } :host { display: block; }`,
})
export class PageHead {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly icon = input<IconName>('dashboard');
}
