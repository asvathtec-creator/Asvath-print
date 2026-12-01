import { HttpErrorResponse } from '@angular/common/http';
import { describeError } from './api.service';

const http = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

describe('describeError', () => {
  it('sem internet no telemóvel é distinto de servidor inacessível', () => {
    expect(describeError(http(0), false).kind).toBe('offline');
    expect(describeError(http(0), false).message).toMatch(/internet/i);
    expect(describeError(http(0), true).kind).toBe('network');
    expect(describeError(http(0), true).message).toMatch(/servidor/i);
  });

  it('5xx => erro do servidor, sem detalhes internos', () => {
    const e = describeError(http(500, { error: { code: 'X', message: 'stack: prisma.user.findMany()' } }), true);
    expect(e.kind).toBe('server');
    expect(e.message).not.toMatch(/prisma|stack/i);
  });

  it('403, 4xx com mensagem do servidor e 4xx sem corpo', () => {
    expect(describeError(http(403), true).kind).toBe('forbidden');
    expect(describeError(http(400, { error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.' } }), true)).toEqual({ kind: 'client', message: 'Dados inválidos.' });
    expect(describeError(http(404), true).message).toContain('404');
  });

  it('erros que não são HTTP', () => {
    expect(describeError(new Error('config.json: apiUrl inválido'), true)).toEqual({ kind: 'unknown', message: 'config.json: apiUrl inválido' });
    expect(describeError('lixo', true).kind).toBe('unknown');
  });
});
