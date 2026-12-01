import { ConfigService } from './config.service';

const make = () => new ConfigService();

describe('ConfigService', () => {
  it('aceita HTTPS na app nativa e tira a barra final', () => {
    const c = make();
    c.apply({ apiUrl: 'https://api.asvath.exemplo.ao/api/v1/' }, true);
    expect(c.apiUrl).toBe('https://api.asvath.exemplo.ao/api/v1');
    expect(c.apiHost).toBe('api.asvath.exemplo.ao');
    expect(c.allowsInsecureHttp).toBe(false);
  });

  it('na app nativa recusa localhost/127.0.0.1 (seria o próprio telemóvel)', () => {
    for (const url of ['http://localhost:3000/api/v1', 'https://localhost/api/v1', 'http://127.0.0.1:3000/api/v1']) {
      expect(() => make().apply({ apiUrl: url, allowInsecureHttp: true }, true)).toThrow(/localhost/);
    }
  });

  it('na app nativa recusa HTTP simples, exceto com "allowInsecureHttp" (só no config de desenvolvimento)', () => {
    expect(() => make().apply({ apiUrl: 'http://192.168.1.50:3000/api/v1' }, true)).toThrow(/HTTPS/);
    const c = make();
    c.apply({ apiUrl: 'http://192.168.1.50:3000/api/v1', allowInsecureHttp: true }, true);
    expect(c.apiUrl).toBe('http://192.168.1.50:3000/api/v1');
    expect(c.allowsInsecureHttp).toBe(true);
  });

  it('no navegador (desenvolvimento) aceita localhost em HTTP', () => {
    const c = make();
    c.apply({ apiUrl: 'http://localhost:3000/api/v1' }, false);
    expect(c.apiUrl).toBe('http://localhost:3000/api/v1');
  });

  it('rejeita "apiUrl" em falta ou inválido', () => {
    for (const bad of [undefined, '', 'api.exemplo.ao', 'ftp://x', 42]) expect(() => make().apply({ apiUrl: bad }, false)).toThrow(/apiUrl/);
  });

  it('load(): lê config.json, e falha com mensagem clara se não existir', async () => {
    const c = make();
    await c.load((async () => ({ ok: true, json: async () => ({ apiUrl: 'https://a.exemplo.ao/api/v1' }) })) as unknown as typeof fetch, true);
    expect(c.apiUrl).toBe('https://a.exemplo.ao/api/v1');
    await expect(make().load((async () => ({ ok: false })) as unknown as typeof fetch, true)).rejects.toThrow(/config\.json/);
  });
});
