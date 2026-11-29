import { Component, computed, input } from '@angular/core';
import { formatNumber } from '../core/format';

export interface Bar { label: string; value: number }

/** Gráfico de barras simples em SVG (sem biblioteca externa). Inclui tabela alternativa para leitores de ecrã. */
@Component({
  selector: 'app-bar-chart',
  template: `
    <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" role="img" [attr.aria-label]="title()" preserveAspectRatio="none" class="chart">
      @for (b of bars(); track b.label; let i = $index) {
        <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" fill="#0b2a5b"><title>{{ b.label }}: {{ b.text }}</title></rect>
      }
      <line x1="0" [attr.y1]="height - 20" [attr.x2]="width" [attr.y2]="height - 20" stroke="#d9dee5" />
    </svg>
    <div class="axis"><span>{{ first() }}</span><span>máx.: {{ max() }}</span><span>{{ last() }}</span></div>
    <table class="sr-only"><caption>{{ title() }}</caption>@for (d of data(); track d.label) {<tr><th>{{ d.label }}</th><td>{{ d.value }}</td></tr>}</table>
  `,
  styles: `
    .chart { width: 100%; height: 180px; display: block; background: #f5f7fa; border-radius: 4px; }
    .axis { display: flex; justify-content: space-between; font-size: .75rem; color: #5b6573; margin-top: 4px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class BarChart {
  readonly data = input.required<Bar[]>();
  readonly title = input('Gráfico');
  readonly width = 600;
  readonly height = 180;
  readonly max = computed(() => formatNumber(Math.max(0, ...this.data().map((d) => d.value))));
  readonly first = computed(() => this.data()[0]?.label ?? '');
  readonly last = computed(() => this.data().at(-1)?.label ?? '');
  readonly bars = computed(() => {
    const data = this.data();
    const peak = Math.max(1, ...data.map((d) => d.value));
    const slot = this.width / Math.max(1, data.length);
    return data.map((d, i) => {
      const h = (d.value / peak) * (this.height - 30);
      return { label: d.label, text: formatNumber(d.value), x: i * slot + slot * 0.1, w: slot * 0.8, h, y: this.height - 20 - h };
    });
  });
}
