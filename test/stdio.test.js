import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

test('MCP initialize, tools/list, tools/call over stdio', async () => {
  const child = spawn(process.execPath, ['src/server.js'], { stdio: ['pipe', 'pipe', 'pipe'] });
  const waiting = new Map();
  const lines = createInterface({ input: child.stdout });
  let errors = '';
  child.stderr.on('data', chunk => { errors += chunk; });
  lines.on('line', line => {
    const reply = JSON.parse(line);
    waiting.get(reply.id)?.(reply);
  });
  const call = (id, method, params) => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`MCP timeout: ${errors}`)), 8000);
    waiting.set(id, value => { clearTimeout(timeout); waiting.delete(id); resolve(value); });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  try {
    const init = await call(1, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'smoke-test', version: '1' } });
    assert.ok(init.result?.serverInfo);
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    const list = await call(2, 'tools/list', {});
    assert.deepEqual(list.result.tools.map(t => t.name).sort(), ['audit_html', 'check_jsonld']);
    const audit = await call(3, 'tools/call', { name: 'audit_html', arguments: { html: '<title>Demo</title>', pageUrl: 'https://example.com/' } });
    assert.equal(JSON.parse(audit.result.content[0].text).titles[0], 'Demo');
    const invalid = await call(4, 'tools/call', { name: 'audit_html', arguments: { html: 123, pageUrl: 'x' } });
    assert.ok(invalid.error || invalid.result?.isError);
  } finally {
    child.kill();
    lines.close();
  }
});
