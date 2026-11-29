import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatNumber, formatPeriod } from '../core/format';
import { Granularity } from '../core/models';

export interface Bar { label: string; value: number }

/** Escala "redonda" para o eixo vertical (1, 2, 5 × 10ⁿ). */
export function niceMax(peak: number): number {
  if (peak <= 0) return 1;
  const mag = 10 ** Math.floor(Math.log10(peak));
  const n = peak / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

/**
 * Gráfico de barras em HTML/CSS (sem biblioteca): cantos arredondados, grelha discreta, eixos com datas,
 * máximo destacado, dica ao passar o rato E ao focar com o teclado (setas, Home/End) e tabela alternativa para leitores de ecrã.
 */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="chart">
      @if (peakBar(); as m) {
        <figcaption class="legend"><span class="swatch max"></span>Máximo: <strong class="tnum">{{ m.text }}</strong> {{ unit() }} em {{ m.display }}</figcaption>
      }
      <div class="frame">
        <div class="yaxis" aria-hidden="true">@for (t of ticks(); track $index) { <span class="tnum">{{ t.text }}</span> }</div>
        <div class="plot" tabindex="0" role="group" [attr.aria-label]="title() + '. Use as setas esquerda e direita para percorrer os valores.'"
             (keydown)="key($event)" (blur)="active.set(null)" (focus)="onFocus()" (pointerleave)="active.set(null)">
          <div class="grid" aria-hidden="true">@for (t of ticks(); track $index) { <i [style.bottom.%]="t.pct"></i> }</div>
          <div class="bars" [style.--gap.px]="bars().length > 40 ? 1 : 3">
            @for (b of bars(); track $index; let i = $index) {
              <div class="slot" (pointerenter)="active.set(i)">
                <span class="bar" [class.max]="b.isMax" [class.on]="active() === i" [style.height.%]="b.pct"></span>
              </div>
            }
          </div>
          @if (activeBar(); as a) {
            <div class="tip" [class.l]="a.center < 16" [class.r]="a.center > 84" [style.left.%]="a.center" aria-hidden="true">
              <span class="tdate">{{ a.display }}</span><span class="tval tnum">{{ a.text }} {{ unit() }}</span>
            </div>
          }
        </div>
        <div class="xaxis" aria-hidden="true">@for (x of xTicks(); track x.i) { <span [style.left.%]="x.center">{{ x.display }}</span> }</div>
      </div>
      <div class="sr-only" aria-live="polite">{{ liveText() }}</div>
      <table class="sr-only"><caption>{{ title() }}</caption>@for (d of data(); track $index) {<tr><th>{{ d.label }}</th><td>{{ d.value }}</td></tr>}</table>
    </figure>
  `,
  styles: `
    .chart { margin: 0; }
    .legend { display: flex; align-items: center; gap: 6px; margin-bottom: var(--s-2); font-size: var(--asv-fs-sm); color: var(--asv-ink-2); }
    .swatch { width: 10px; height: 10px; border-radius: 3px; background: var(--asv-navy); }
    .frame { display: grid; grid-template-columns: auto 1fr; gap: var(--s-2); }
    .yaxis { display: flex; flex-direction: column; justify-content: space-between; height: 200px; font-size: var(--asv-fs-xs); color: var(--asv-ink-2); text-align: right; transform: translateY(-7px); padding-bottom: 0; }
    .plot { position: relative; height: 200px; border-bottom: 1px solid var(--asv-line); border-radius: 2px; }
    .grid i { position: absolute; left: 0; right: 0; height: 0; border-top: 1px dashed var(--asv-line); }
    .grid i:last-child { display: none; }
    .bars { position: absolute; inset: 0; display: flex; align-items: flex-end; gap: var(--gap, 3px); }
    .slot { flex: 1 1 0; min-width: 0; height: 100%; display: flex; align-items: flex-end; }
    .bar { display: block; width: 100%; min-height: 2px; background: var(--asv-accent-bar); border-radius: 4px 4px 0 0; transition: height .25s ease-out, filter .12s; }
    .bar.max { background: var(--asv-navy); }
    .bar.on { filter: brightness(1.25); box-shadow: 0 0 0 2px var(--asv-surface), 0 0 0 4px var(--asv-accent); }
    .tip { position: absolute; top: 4px; transform: translateX(-50%); z-index: 2; pointer-events: none; display: flex; flex-direction: column; gap: 2px; padding: 6px 10px; border-radius: 6px; background: var(--asv-navy); color: #fff; white-space: nowrap; box-shadow: 0 4px 12px rgba(11,42,85,.25); }
    .tip.l { transform: none; } .tip.r { transform: translateX(-100%); }
    .tdate { font-size: var(--asv-fs-xs); color: var(--asv-ice-text); } .tval { font-size: var(--asv-fs-md); font-weight: 600; }
    .xaxis { grid-column: 2; position: relative; height: 20px; font-size: var(--asv-fs-xs); color: var(--asv-ink-2); }
    .xaxis span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; }
    .xaxis span:first-child { transform: none; } .xaxis span:last-child { transform: translateX(-100%); }
  `,
})
export class BarChart {
  readonly data = input.required<Bar[]>();
  readonly title = input('Gráfico');
  readonly unit = input('trabalhos');
  readonly granularity = input<Granularity>('day');
  readonly active = signal<number | null>(null);

  readonly top = computed(() => niceMax(Math.max(0, ...this.data().map((d) => d.value))));
  readonly ticks = computed(() => {
    const t = this.top();
    const levels = t >= 4 ? [t, t / 2, 0] : [t, 0];
    return levels.map((v) => ({ text: formatNumber(v), pct: (v / t) * 100 }));
  });
  readonly bars = computed(() => {
    const data = this.data();
    const peak = Math.max(0, ...data.map((d) => d.value));
    const maxIdx = peak > 0 ? data.findIndex((d) => d.value === peak) : -1;
    const n = Math.max(1, data.length);
    return data.map((d, i) => ({
      display: formatPeriod(d.label, this.granularity()), text: formatNumber(d.value), value: d.value,
      pct: (d.value / this.top()) * 100, isMax: i === maxIdx, center: ((i + 0.5) / n) * 100,
    }));
  });
  readonly peakBar = computed(() => this.bars().find((b) => b.isMax) ?? null);
  readonly activeBar = computed(() => { const i = this.active(); return i === null ? null : (this.bars()[i] ?? null); });
  readonly liveText = computed(() => { const a = this.activeBar(); return a ? `${a.display}: ${a.text} ${this.unit()}` : ''; });
  readonly xTicks = computed(() => {
    const b = this.bars();
    if (b.length === 0) return [];
    const step = Math.max(1, Math.ceil(b.length / 6));
    const out = b.map((x, i) => ({ i, center: x.center, display: x.display })).filter((x) => x.i % step === 0);
    const last = b.length - 1;
    if (out.at(-1)?.i !== last && last - (out.at(-1)?.i ?? 0) >= Math.ceil(step / 2)) out.push({ i: last, center: b[last].center, display: b[last].display });
    return out;
  });

  onFocus(): void { if (this.active() === null && this.bars().length) this.active.set(this.peakBar() ? this.bars().indexOf(this.peakBar()!) : 0); }
  key(e: KeyboardEvent): void {
    const n = this.bars().length;
    if (!n) return;
    const cur = this.active() ?? 0;
    const next = e.key === 'ArrowRight' ? Math.min(n - 1, cur + 1) : e.key === 'ArrowLeft' ? Math.max(0, cur - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
    if (next === null) return;
    e.preventDefault();
    this.active.set(next);
  }
}
