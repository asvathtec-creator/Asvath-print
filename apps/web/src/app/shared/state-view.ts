import { Component, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatButtonModule } from '@angular/material/button';
import { output } from '@angular/core';

/** Estados comuns de uma vista: a carregar, erro (com "Tentar de novo"), vazio; senão mostra o conteúdo. */
@Component({
  selector: 'app-state',
  imports: [MatProgressSpinnerModule, MatButtonModule],
  template: `
    @if (loading()) {
      <div class="state" role="status" aria-live="polite"><mat-spinner diameter="32" style="margin: 0 auto 8px" />A carregar…</div>
    } @else if (error()) {
      <div class="state error" role="alert">
        <p>{{ error() }}</p>
        <button mat-stroked-button type="button" (click)="retry.emit()">Tentar de novo</button>
      </div>
    } @else if (empty()) {
      <div class="state">{{ emptyText() }}</div>
    } @else {
      <ng-content />
    }
  `,
})
export class StateView {
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly empty = input(false);
  readonly emptyText = input('Sem dados para mostrar.');
  readonly retry = output<void>();
}
