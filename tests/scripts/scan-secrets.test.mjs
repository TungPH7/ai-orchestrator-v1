import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SECRET_VARIABLES } from '../../lib/quality/secret-values.mjs';
import { ROOT } from '../helpers/kit.mjs';

// qa had no allowed way to check that its evidence held no password: gh-guard keeps the password off command lines, so
// qa built the name of the variable from pieces (private-car-v1, PCAR-66), or could only say it had not checked
// (PCAR-94, PCAR-96). scan-secrets reads the values from its own environment and prints paths and counts, never a value.
// Every value here is made up.
const USER = 'qa-user';
const PASSWORD = 'Fake pass&word-42';

// This machine's own secrets stay out of the runs: only the made-up ones are looked for.
const cleanEnv = (extra) => {
  const env = { ...process.env };
  for (const name of SECRET_VARIABLES) delete env[name];
  return { ...env, ...extra };
};
const scan = (args, env) => spawnSync(process.execPath, [join(ROOT, 'scripts', 'scan-secrets.mjs'), ...args], { encoding: 'utf8', env: cleanEnv(env) });

const evidence = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'scan-secrets-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'PCAR-1', 'shots'), { recursive: true });
  writeFileSync(join(dir, 'PCAR-1', 'redirect.txt'), `308 https://${USER}:${encodeURIComponent(PASSWORD)}@dev.example/vi\n`);
  writeFileSync(join(dir, 'PCAR-1', 'shots', 'headers.txt'), `Authorization: Basic ${Buffer.from(`${USER}:${PASSWORD}`).toString('base64')}\nx ${PASSWORD}\n`);
  writeFileSync(join(dir, 'PCAR-1', 'e2e-run.txt'), '12 passed\n');
  return dir;
};

test('scan-secrets names each file that holds the basic auth, with its count, and never the value', (t) => {
  const dir = evidence(t);
  const run = scan([join(dir, 'PCAR-1')], { E2E_HTTP_USER: USER, E2E_HTTP_PASSWORD: PASSWORD });
  assert.equal(run.status, 1, run.stderr);
  const out = run.stdout.replaceAll('\\', '/');
  assert.match(out, /PCAR-1\/redirect\.txt: 1 \(E2E_HTTP_PASSWORD\)/);
  assert.match(out, /PCAR-1\/shots\/headers\.txt: 2 \(E2E_HTTP_PASSWORD\)/);
  assert.doesNotMatch(out, /e2e-run\.txt/);
  assert.match(out, /3 hits in 2 of 3 files/);
  for (const form of [PASSWORD, encodeURIComponent(PASSWORD), Buffer.from(`${USER}:${PASSWORD}`).toString('base64')]) {
    assert.equal(`${run.stdout}${run.stderr}`.includes(form), false, 'no value is printed');
  }
});

test('scan-secrets passes a folder with no secret, and AO_ENV_AUTH of your session is looked for too', (t) => {
  const dir = evidence(t);
  const clean = scan([join(dir, 'PCAR-1', 'e2e-run.txt')], { AO_ENV_AUTH: `${USER}:${PASSWORD}` });
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(clean.stdout, /no secret in 1 file/);
  const found = scan([dir], { AO_ENV_AUTH: `${USER}:${PASSWORD}` });
  assert.equal(found.status, 1);
  assert.match(found.stdout, /\(AO_ENV_AUTH\)/);
});

test('scan-secrets says it cannot tell when no secret is set, or when a path is missing', (t) => {
  const dir = evidence(t);
  const none = scan([dir], {});
  assert.equal(none.status, 2);
  assert.match(none.stderr, /no secret to look for: none of E2E_HTTP_PASSWORD, AO_ENV_AUTH/);
  const missing = scan([join(dir, 'nothing-here')], { E2E_HTTP_USER: USER, E2E_HTTP_PASSWORD: PASSWORD });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /nothing-here/);
  const usage = scan([], { E2E_HTTP_USER: USER, E2E_HTTP_PASSWORD: PASSWORD });
  assert.equal(usage.status, 2);
  assert.match(usage.stderr, /usage: node \.ai-orchestrator\/scripts\/scan-secrets\.mjs/);
});
