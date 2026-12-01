import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconName, iconPaths } from './icons';

/** Ícone decorativo (sempre aria-hidden). Um botão só com ícone tem de ter aria-label no próprio botão. */
@Component({
  selector: 'asv-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `<svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" focusable="false">@for (d of paths(); track $index) {<path [attr.d]="d" />}</svg>`,
  styles: `:host { display: inline-flex; line-height: 0; flex: none; } svg { display: block; }`,
})
export class AsvIcon {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  readonly paths = computed<readonly string[]>(() => iconPaths(this.name()));
}
