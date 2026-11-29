import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AsvIcon } from './icon';
import { IconName } from './icons';

export type ChipKind = 'ok' | 'warn' | 'err' | 'info' | 'mute' | 'solid';

/** Chip de estado: cor semântica + ícone + texto (a cor nunca é a única pista). */
@Component({
  selector: 'asv-chip',
  imports: [AsvIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'chip ' + kind()" [class.small]="small()">@if (icon(); as i) { <asv-icon [name]="i" [size]="small() ? 12 : 14" /> }<ng-content /></span>`,
  styles: `:host { display: inline-flex; }`,
})
export class AsvChip {
  readonly kind = input<ChipKind>('mute');
  readonly icon = input<IconName | null>(null);
  readonly small = input(false);
}
