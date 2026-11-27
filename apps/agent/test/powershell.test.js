import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createEventReader, parsePowerShellOutput } from '../src/powershell.js';

const encode = (obj) => `ASVJSON:${Buffer.from(JSON.stringify(obj), 'utf8').toString('base64')}\r\n`;

test('descodifica JSON em base64 UTF-8 (acentos preservados) e normaliza listas', () => {
  const out = parsePowerShellOutput(`ruído\r\n${encode({ ok: true, printers: 'Única', events: { recordId: 1, properties: { index: 0, value: 'Relatório' } } })}`);
  assert.deepEqual(out.printers, ['Única']);
  assert.equal(out.events[0].properties[0].value, 'Relatório');
});

test('sem linha ASVJSON => erro claro', () => {
  assert.throws(() => parsePowerShellOutput('nada'), /não devolveu resultado/);
});

function fakeSpawn({ stdout = '', stderr = '', code = 0, error = null, hang = false } = {}) {
  const calls = [];
  const impl = (cmd, args, opts) => {
    calls.push({ cmd, args, opts });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => child.emit('close', null);
    if (!hang) setImmediate(() => {
      if (error) return child.emit('error', error);
      child.stdout.emit('data', Buffer.from(stdout, 'utf8'));
      if (stderr) child.stderr.emit('data', Buffer.from(stderr, 'utf8'));
      child.emit('close', code);
    });
    return child;
  };
  impl.calls = calls;
  return impl;
}

test('chama o PowerShell com argumentos separados, sem shell', async () => {
  const spawnImpl = fakeSpawn({ stdout: encode({ ok: true, events: [] }) });
  const r = await createEventReader({ powershell: 'powershell.exe', spawnImpl }).read({ afterRecordId: 55, sinceHours: 24, maxEvents: 10 });
  assert.equal(r.ok, true);
  const { cmd, args, opts } = spawnImpl.calls[0];
  assert.equal(cmd, 'powershell.exe');
  assert.equal(opts.shell, false);
  assert.ok(args.includes('-NoProfile') && args.includes('-File'));
  assert.deepEqual(args.slice(-6), ['-AfterRecordId', '55', '-SinceHours', '24', '-MaxEvents', '10']);
  assert.ok(args.every((a) => typeof a === 'string'));
});

test('valores não numéricos nunca chegam ao PowerShell', async () => {
  const spawnImpl = fakeSpawn({ stdout: encode({ ok: true }) });
  const r = await createEventReader({ spawnImpl }).read({ afterRecordId: '1; Remove-Item *' });
  assert.equal(r.ok, false);
  assert.equal(spawnImpl.calls.length, 0);
});

test('erro reportado pelo script (registo inexistente) => ok:false com mensagem', async () => {
  const spawnImpl = fakeSpawn({ stdout: encode({ ok: false, error: 'canal não encontrado' }) });
  const r = await createEventReader({ spawnImpl }).read({});
  assert.equal(r.ok, false);
  assert.match(r.error, /canal/);
});

test('PowerShell inexistente, saída vazia e timeout => ok:false sem lançar', async () => {
  assert.equal((await createEventReader({ spawnImpl: fakeSpawn({ error: new Error('ENOENT') }) }).read({})).ok, false);
  assert.equal((await createEventReader({ spawnImpl: fakeSpawn({ stdout: '', stderr: 'boom', code: 1 }) }).read({})).ok, false);
  const r = await createEventReader({ spawnImpl: fakeSpawn({ hang: true }), timeoutMs: 30 }).read({});
  assert.equal(r.ok, false);
  assert.match(r.error, /excedeu/);
});
