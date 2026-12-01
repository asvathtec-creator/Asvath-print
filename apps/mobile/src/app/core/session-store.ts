import { InjectionToken } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { User } from './models';

export interface StoredSession { token: string; expiresAt: string; user: User }

/** Onde a sessão (token incluído) é guardada. Na app nativa: armazenamento seguro; no navegador: sessionStorage. */
export interface SessionStore {
  load(): Promise<StoredSession | null>;
  save(session: StoredSession): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'asv.session';

function parse(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<StoredSession>;
    return s?.token && s.user && s.expiresAt ? (s as StoredSession) : null;
  } catch { return null; }
}

/** Navegador (desenvolvimento): sessionStorage — desaparece ao fechar o separador. NUNCA usado na app nativa. */
export class BrowserSessionStore implements SessionStore {
  async load(): Promise<StoredSession | null> { return parse(sessionStorage.getItem(KEY)); }
  async save(session: StoredSession): Promise<void> { sessionStorage.setItem(KEY, JSON.stringify(session)); }
  async clear(): Promise<void> { sessionStorage.removeItem(KEY); }
}

/** Contrato mínimo do plugin @aparajita/capacitor-secure-storage (Android Keystore). */
export interface SecureStoragePlugin {
  get(key: string): Promise<unknown>;
  set(key: string, data: string): Promise<void>;
  remove(key: string): Promise<unknown>;
}

/**
 * App nativa: Android Keystore (AES-GCM), via @aparajita/capacitor-secure-storage. Importado só quando é preciso
 * (no navegador esse plugin guardaria em localStorage, sem cifra: por isso nunca é carregado fora da app nativa).
 */
export class NativeSessionStore implements SessionStore {
  constructor(private readonly loader: () => Promise<SecureStoragePlugin> = async () => (await import('@aparajita/capacitor-secure-storage')).SecureStorage as unknown as SecureStoragePlugin) {}
  async load(): Promise<StoredSession | null> {
    const raw = await (await this.loader()).get(KEY);
    return typeof raw === 'string' ? parse(raw) : raw && typeof raw === 'object' ? parse(JSON.stringify(raw)) : null;
  }
  async save(session: StoredSession): Promise<void> { await (await this.loader()).set(KEY, JSON.stringify(session)); }
  async clear(): Promise<void> { await (await this.loader()).remove(KEY); }
}

export const SESSION_STORE = new InjectionToken<SessionStore>('SESSION_STORE', {
  providedIn: 'root',
  factory: () => (Capacitor.isNativePlatform() ? new NativeSessionStore() : new BrowserSessionStore()),
});
