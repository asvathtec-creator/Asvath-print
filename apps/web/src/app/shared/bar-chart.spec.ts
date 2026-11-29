import { TestBed } from '@angular/core/testing';
import { BarChart, niceMax } from './bar-chart';

describe('BarChart', () => {
  it('escala redonda do eixo', () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(130)).toBe(200);
    expect(niceMax(480)).toBe(500);
  });

  it('destaca o máximo e mostra a dica ao navegar com o teclado', () => {
    const fixture = TestBed.createComponent(BarChart);
    fixture.componentRef.setInput('data', [{ label: '2026-11-26', value: 2 }, { label: '2026-11-27', value: 9 }, { label: '2026-11-28', value: 4 }]);
    fixture.componentRef.setInput('title', 'Trabalhos por dia');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Máximo');
    expect(el.textContent).toContain('27/11/2026');
    expect(el.querySelectorAll('.bar.max').length).toBe(1);
    expect(el.querySelector('.tip')).toBeNull();
    const plot = el.querySelector('.plot') as HTMLElement;
    plot.dispatchEvent(new Event('focus')); // ao focar, a dica abre no valor máximo (27/11)
    fixture.detectChanges();
    expect(el.querySelector('.tip')?.textContent).toContain('27/11/2026');
    plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('.tip')?.textContent).toContain('28/11/2026');
    expect(el.querySelector('.tip')?.textContent).toContain('4 trabalhos');
    // tabela alternativa para leitores de ecrã
    expect(el.querySelectorAll('table.sr-only tr').length).toBe(3);
  });
});
