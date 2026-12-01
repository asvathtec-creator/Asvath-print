import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

export interface RuntimeConfig { apiUrl?: unknown; allowInsecureHttp?: unknown }

/**
 * Configuração de execução (config.json, copiado do ambiente certo no build): o URL da API NÃO está fixo no código.
 * Regras de segurança (validadas no arranque, com mensagem clara):
 *  - na app nativa, "localhost"/127.0.0.1 é o próprio telemóvel => recusado;
 *  - HTTP simples só se o config.json do ambiente de DESENVOLVIMENTO o autorizar ("allowInsecureHttp": true).
 */
@Injectable({ providedIn: 'root' })
export class ConfigService {
  private url = '';
  private insecure = false;

  async load(fetcher: typeof fetch = fetch, isNative: boolean = Capacitor.isNativePlatform()): Promise<void> {
    const res = await fetcher('config.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Não foi possível ler config.json. Em desenvolvimento, corra "npm run mobile:config -- <IP-do-PC>".');
    this.apply((await res.json()) as RuntimeConfig, isNative);
  }

  apply(json: RuntimeConfig, isNative: boolean): void {
    if (typeof json.apiUrl !== 'string' || !/^https?:\/\//.test(json.apiUrl)) throw new Error('config.json: "apiUrl" inválido (tem de começar por http:// ou https://).');
    const apiUrl = json.apiUrl.replace(/\/+$/, '');
    const host = new URL(apiUrl).hostname;
    const insecure = json.allowInsecureHttp === true;
    if (isNative && ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
      throw new Error('config.json: dentro do telemóvel "localhost" é o próprio telemóvel. Use o IP do computador (desenvolvimento) ou o endereço HTTPS do servidor (produção).');
    }
    if (apiUrl.startsWith('http://') && isNative && !insecure) {
      throw new Error('config.json: a app nativa não aceita HTTP simples. Use HTTPS (só em desenvolvimento é permitido "allowInsecureHttp": true).');
    }
    this.url = apiUrl;
    this.insecure = insecure;
  }

  get apiUrl(): string { return this.url; }
  /** Verdadeiro só no ambiente de desenvolvimento autorizado a usar HTTP. */
  get allowsInsecureHttp(): boolean { return this.insecure; }
  /** Só o servidor (sem caminho), para mostrar no ecrã "Conta". */
  get apiHost(): string { try { return new URL(this.url).host; } catch { return ''; } }
}
