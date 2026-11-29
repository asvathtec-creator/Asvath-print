import { Injectable } from '@angular/core';

/** Configuração de execução (public/config.json): o URL da API não está fixo no código. */
@Injectable({ providedIn: 'root' })
export class ConfigService {
  private url = '';

  async load(fetcher: typeof fetch = fetch): Promise<void> {
    const res = await fetcher('config.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Não foi possível ler config.json.');
    const json = (await res.json()) as { apiUrl?: unknown };
    if (typeof json.apiUrl !== 'string' || !/^https?:\/\//.test(json.apiUrl)) throw new Error('config.json: "apiUrl" inválido.');
    this.url = json.apiUrl.replace(/\/+$/, '');
  }

  get apiUrl(): string {
    return this.url;
  }
}
