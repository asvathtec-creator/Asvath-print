import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Logótipo ASVATH: "marca de registo" de impressão (círculo + cruz) sobre quadrado azul. SVG inline, sem ficheiros. */
@Component({
  selector: 'asv-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 32 32" [attr.width]="size()" [attr.height]="size()" focusable="false">
      <rect width="32" height="32" rx="8" class="bg" />
      <circle cx="16" cy="16" r="7" class="ring" />
      <path d="M16 5v22M5 16h22" class="cross" />
      <circle cx="16" cy="16" r="2.6" class="dot" />
    </svg>`,
  styles: `
    :host { display: inline-flex; line-height: 0; flex: none; }
    .bg { fill: var(--asv-navy); } .ring, .cross { fill: none; stroke: #fff; stroke-width: 1.8; stroke-linecap: round; } .dot { fill: #6fa8ff; }
    :host(.on-dark) .bg { fill: #ffffff; } :host(.on-dark) .ring, :host(.on-dark) .cross { stroke: var(--asv-navy); } :host(.on-dark) .dot { fill: var(--asv-accent); }
  `,
})
export class AsvLogo { readonly size = input(32); }
