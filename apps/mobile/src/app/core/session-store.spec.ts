import { BrowserSessionStore, NativeSessionStore, SecureStoragePlugin, StoredSession } from './session-store';

const session: StoredSession = {
  token: 'tok_secreto', expiresAt: '2099-01-01T00:00:00.000Z',
  user: { id: 'u1', email: 'a@b.pt', name: 'Ana', role: 'VIEWER', active: true, createdAt: '2026-01-01T00:00:00Z', lastLoginAt: null },
};

function fakePlugin() {
  const data = new Map<string, string>();
  const plugin: SecureStoragePlugin = {
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => { data.set(k, v); },
    remove: async (k) => data.delete(k),
  };
  return { data, plugin };
}

describe('SessionStore', () => {
  it('navegador: guarda, lê e apaga (sessionStorage)', async () => {
    const s = new BrowserSessionStore();
    await s.clear();
    expect(await s.load()).toBeNull();
    await s.save(session);
    expect((await s.load())?.token).toBe('tok_secreto');
    await s.clear();
    expect(await s.load()).toBeNull();
  });

  it('nativo: usa o armazenamento seguro (e NÃO o localStorage/sessionStorage)', async () => {
    const { data, plugin } = fakePlugin();
    const s = new NativeSessionStore(async () => plugin);
    localStorage.clear(); sessionStorage.clear();
    await s.save(session);
    expect(data.size).toBe(1);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect((await s.load())?.user.name).toBe('Ana');
    await s.clear();
    expect(data.size).toBe(0);
    expect(await s.load()).toBeNull();
  });

  it('dados corrompidos ou incompletos => sem sessão (não lança)', async () => {
    const { data, plugin } = fakePlugin();
    const s = new NativeSessionStore(async () => plugin);
    data.set('asv.session', '{lixo');
    expect(await s.load()).toBeNull();
    data.set('asv.session', JSON.stringify({ token: 'x' }));
    expect(await s.load()).toBeNull();
  });
});
