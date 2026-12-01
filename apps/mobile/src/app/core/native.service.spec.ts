import { backAction } from './native.service';

describe('botão Voltar do Android', () => {
  it('nas rotas raiz minimiza a app (não fecha nem volta ao login)', () => {
    for (const url of ['/login', '/app', '/app/resumo', '/app/historico', '/app/equipamentos', '/app/conta', '/app/resumo?x=1', '/login?expired=1']) {
      expect(backAction(url, true)).toBe('minimize');
    }
  });
  it('fora das raízes volta atrás; sem histórico minimiza', () => {
    expect(backAction('/app/outra', true)).toBe('back');
    expect(backAction('/app/outra', false)).toBe('minimize');
  });
});
