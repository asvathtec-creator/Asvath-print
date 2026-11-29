import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AsvIcon } from './icon';

/**
 * Estados comuns de uma vista: a carregar (skeleton), erro (com "Tentar de novo"), vazio (com sugestão e ação opcional);
 * caso contrário mostra o conteúdo projetado. Ilustrações em SVG inline.
 */
@Component({
  selector: 'app-state',
  imports: [MatButtonModule, AsvIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <div class="skel" role="status" aria-live="polite">
        <span class="cdk-visually-hidden">A carregar…</span>
        @switch (skeleton()) {
          @case ('cards') { <div class="cards">@for (i of [1, 2, 3, 4]; track i) { <div class="skeleton box"></div> }</div> }
          @case ('table') { <div class="skeleton head"></div>@for (i of [1, 2, 3, 4, 5, 6]; track i) { <div class="skeleton row"></div> } }
          @default { <div class="skeleton row w60"></div><div class="skeleton row"></div><div class="skeleton row w80"></div> }
        }
      </div>
    } @else if (error()) {
      <div class="box state" role="alert">
        <svg class="art" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
          <rect x="30" y="14" width="60" height="68" rx="6" class="sheet" /><path d="M60 34l16 28H44z" class="warn" /><path d="M60 44v8M60 57v.01" class="mark" />
        </svg>
        <h2>Não foi possível carregar</h2>
        <p class="muted">{{ error() }}</p>
        <button mat-stroked-button type="button" (click)="retry.emit()"><asv-icon name="refresh" [size]="18" /> Tentar de novo</button>
      </div>
    } @else if (empty()) {
      <div class="box state">
        <svg class="art" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
          <rect x="22" y="40" width="76" height="34" rx="8" class="sheet" /><rect x="34" y="20" width="52" height="26" rx="3" class="paper" />
          <path d="M42 30h36M42 37h22" class="line" /><rect x="34" y="58" width="52" height="22" rx="3" class="paper" /><circle cx="86" cy="52" r="2.5" class="dot" />
        </svg>
        <h2>{{ emptyText() }}</h2>
        @if (emptyHint()) { <p class="muted">{{ emptyHint() }}</p> }
        @if (emptyAction()) { <button mat-stroked-button type="button" (click)="action.emit()">{{ emptyAction() }}</button> }
      </div>
    } @else {
      <ng-content />
    }
  `,
  styles: `
    :host { display: block; }
    .box { background: var(--asv-surface); border: 1px dashed var(--asv-line); border-radius: var(--asv-radius); }
    .state { display: flex; flex-direction: column; align-items: center; gap: var(--s-2); padding: var(--s-6) var(--s-5); text-align: center; }
    .state h2 { font-size: var(--asv-fs-lg); } .state p { max-width: 52ch; }
    .art { width: 120px; height: 96px; margin-bottom: var(--s-2); }
    .sheet { fill: var(--asv-ice); stroke: var(--asv-accent-bar); stroke-width: 1.5; } .paper { fill: #fff; stroke: var(--asv-accent-bar); stroke-width: 1.5; }
    .line { stroke: var(--asv-accent-bar); stroke-width: 1.5; stroke-linecap: round; fill: none; } .dot { fill: var(--asv-accent); }
    .warn { fill: var(--asv-warn-bg); stroke: var(--asv-warn); stroke-width: 1.8; stroke-linejoin: round; } .mark { stroke: var(--asv-warn); stroke-width: 2; stroke-linecap: round; fill: none; }
    .skel { display: flex; flex-direction: column; gap: var(--s-2); }
    .skel .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--s-4); }
    .skel .box { height: 112px; border: 0; } .skel .row { height: 44px; } .skel .head { height: 40px; } .skel .w60 { width: 60%; } .skel .w80 { width: 80%; }
  `,
})
export class StateView {
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly empty = input(false);
  readonly emptyText = input('Sem dados para mostrar.');
  readonly emptyHint = input('');
  readonly emptyAction = input('');
  readonly skeleton = input<'cards' | 'table' | 'block'>('block');
  readonly retry = output<void>();
  readonly action = output<void>();
}
