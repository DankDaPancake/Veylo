import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, stat, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createCaptureDirectory, createCapturedTransport } from '../scripts/evaluate-note-normalization.mjs';

test('capture preserves the exact response consumed by the adapter with one provider call', async () => {
  const directory = await createCaptureDirectory();
  try {
    let count = 0;
    const raw = '{"choices":[{"finish_reason":"stop","message":{"content":"{}"}}],"usage":{"completion_tokens":2}}';
    const transport = createCapturedTransport({ directory, attempt: 1, fetchImpl: async () => {
      count++;
      assert.equal(await readFile(join(directory, '001.request.json'), 'utf8'), '{"messages":[]}');
      return new Response(raw, { headers: { 'content-type': 'application/json' } });
    } });
    const response = await transport.fetchImpl('http://127.0.0.1:18058/v1/chat/completions', { body: '{"messages":[]}' });
    assert.equal(count, 1);
    assert.equal(await response.text(), raw);
    assert.equal(await readFile(transport.capture.responsePath, 'utf8'), raw);
    const paths = [transport.capture.requestPath, transport.capture.responsePath];
    if (process.platform === 'win32') {
      // Inspect the actual inherited file ACLs, independent of localized account names.
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
        $ErrorActionPreference = 'Stop'
        $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
        foreach ($file in (ConvertFrom-Json $env:VEYLO_CAPTURE_PATHS)) {
          $acl = Get-Acl -LiteralPath $file
          $rules = $acl.GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier])
          if ($rules.Count -ne 1 -or !$rules[0].IsInherited -or
              $rules[0].IdentityReference.Value -ne $sid.Value -or
              $rules[0].AccessControlType -ne 'Allow') {
            throw 'Unexpected capture file permissions'
          }
        }
      `], { env: { ...process.env, VEYLO_CAPTURE_PATHS: JSON.stringify(paths) } });
    } else {
      assert.equal((await stat(directory)).mode & 0o777, 0o700);
      for (const path of paths) assert.equal((await stat(path)).mode & 0o777, 0o600);
    }
    assert.equal(transport.capture.finishReason, 'stop');
    assert.equal(transport.capture.usage.completion_tokens, 2);
  } finally { await rm(directory, { recursive: true }); }
});

test('malformed and error bodies are preserved without repairing the provider output', async () => {
  const directory = await createCaptureDirectory();
  try {
    const transport = createCapturedTransport({ directory, attempt: 1, fetchImpl: async () => new Response('invalid-json', { status: 429 }) });
    const response = await transport.fetchImpl('http://127.0.0.1:18058/v1/chat/completions', { body: '{}' });
    assert.equal(response.status, 429);
    assert.equal(await response.text(), 'invalid-json');
    assert.equal(transport.capture.finishReason, null);
    assert.equal(await readFile(transport.capture.responsePath, 'utf8'), 'invalid-json');
  } finally { await rm(directory, { recursive: true }); }
});

test('body overflow is bounded and a failed connection retains its issued request', async () => {
  const directory = await createCaptureDirectory();
  try {
    const large = createCapturedTransport({ directory, attempt: 1, fetchImpl: async () => new Response('x'.repeat(65537)) });
    await assert.rejects(large.fetchImpl('http://127.0.0.1:18058/v1/chat/completions', { body: '{}' }), /CAPTURE_BODY_LIMIT/u);
    const disconnected = createCapturedTransport({ directory, attempt: 2, fetchImpl: async () => { throw new TypeError('network'); } });
    await assert.rejects(disconnected.fetchImpl('http://127.0.0.1:18058/v1/chat/completions', { body: '{}' }), TypeError);
    assert.equal(await readFile(disconnected.capture.requestPath, 'utf8'), '{}');
    assert.equal(disconnected.capture.responsePath, null);
  } finally { await rm(directory, { recursive: true }); }
});
