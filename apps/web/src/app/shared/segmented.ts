import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';

export interface SegmentOption { value: string; label: string }

/** Controlo segmentado (grupo de opções exclusivas): setas do teclado movem a seleção. */
@Component({
  selector: 'asv-segmented',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="seg" role="radiogroup" [attr.aria-label]="label()">
      @for (o of options(); track o.value; let i = $index) {
        <button type="button" role="radio" [attr.aria-checked]="o.value === value()" [attr.tabindex]="o.value === value() ? 0 : -1"
                [class.on]="o.value === value()" (click)="pick(o.value)" (keydown)="key($event, i)">{{ o.label }}</button>
      }
    </div>`,
  styles: `
    .seg { display: inline-flex; padding: 3px; gap: 2px; background: var(--asv-surface-2); border: 1px solid var(--asv-line); border-radius: 10px; }
    button { height: 30px; padding: 0 14px; border: 0; border-radius: 7px; background: transparent; color: var(--asv-ink-2); font-weight: 500; font-size: var(--asv-fs-sm); cursor: pointer; transition: background-color .12s, color .12s; }
    button:hover { color: var(--asv-navy); }
    button.on { background: var(--asv-surface); color: var(--asv-navy); font-weight: 600; box-shadow: 0 0 0 1px var(--asv-line); }
  `,
})
export class Segmented {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly options = input.required<SegmentOption[]>();
  readonly value = input.required<string>();
  readonly label = input('Opções');
  readonly changed = output<string>();

  pick(v: string): void { if (v !== this.value()) this.changed.emit(v); }
  key(e: KeyboardEvent, i: number): void {
    const n = this.options().length;
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + n) % n;
    this.pick(this.options()[next].value);
    queueMicrotask(() => this.host.nativeElement.querySelectorAll<HTMLButtonElement>('button')[next]?.focus());
  }
}
