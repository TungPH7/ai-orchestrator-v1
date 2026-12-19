import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSecrets, MASK, maskSecrets, secretValues } from '../../lib/quality/secret-values.mjs';

// qa printed the basic auth of Development into its run log: curl -w %{url_effective} and %{redirect_url} with a URL
// that held user:password@ (private-car-v1, PCAR-16, PCAR-56, PCAR-94), and the main session masked the logs by hand.
// Every value here is made up.
const USER = 'qa-user';
const PASSWORD = 'Fake pass&word-42';
const ENCODED = encodeURIComponent(PASSWORD);
const BASIC = Buffer.from(`${USER}:${PASSWORD}`).toString('base64');

test('the basic auth of an agent is looked for as the password, its URL form and the base64 of user:password', () => {
  const values = secretValues({ E2E_HTTP_USER: USER, E2E_HTTP_PASSWORD: PASSWORD, PATH: '/usr/bin' });
  assert.deepEqual(values, [{ name: 'E2E_HTTP_PASSWORD', forms: [PASSWORD, ENCODED, BASIC] }]);
});

test('AO_ENV_AUTH of your session gives the same forms, and a password set twice is looked for once', () => {
  assert.deepEqual(secretValues({ AO_ENV_AUTH: `${USER}:${PASSWORD}` }), [{ name: 'AO_ENV_AUTH', forms: [PASSWORD, ENCODED, BASIC] }]);
  const both = secretValues({ AO_ENV_AUTH: `${USER}:${PASSWORD}`, E2E_HTTP_USER: USER, E2E_HTTP_PASSWORD: PASSWORD });
  assert.deepEqual(both.map(({ name }) => name), ['AO_ENV_AUTH']);
});

test('the tokens of the kit are looked for as they are; other variables and values too short to tell are not', () => {
  const values = secretValues({
    GH_TOKEN: 'ghs_fakeReadToken123',
    JIRA_CI_TOKEN: 'fake-jira-ci-token-1',
    ATLASSIAN_AGENT_TOKEN: 'fake-atlassian-token',
    AO_DEV_APP_KEY_FILE: 'C:/keys/dev.pem',
    E2E_HTTP_USER: USER,
    E2E_HTTP_PASSWORD: 'abc',
    HOME: '/home/me',
  });
  assert.deepEqual(values, [
    { name: 'GH_TOKEN', forms: ['ghs_fakeReadToken123'] },
    { name: 'JIRA_CI_TOKEN', forms: ['fake-jira-ci-token-1'] },
    { name: 'ATLASSIAN_AGENT_TOKEN', forms: ['fake-atlassian-token'] },
  ]);
});

test('a log line is masked in every form, keeps its JSON whole, and loses the password of any URL', () => {
  const values = secretValues({ E2E_HTTP_USER: USER, E2E_HTTP_PASSWORD: PASSWORD });
  const line = JSON.stringify({
    type: 'user',
    content: `https://${USER}:${ENCODED}@dev.example/vi 308\nAuthorization: Basic ${BASIC}\npassword ${PASSWORD}\npostgres://app:other-secret@localhost:5432/app`,
  });
  const masked = maskSecrets(line, values);
  for (const form of [PASSWORD, ENCODED, BASIC, 'other-secret']) assert.equal(masked.includes(form), false, form);
  const { content } = JSON.parse(masked);
  assert.equal(content, `https://${USER}:${MASK}@dev.example/vi 308\nAuthorization: Basic ${MASK}\npassword ${MASK}\npostgres://app:${MASK}@localhost:5432/app`);
  assert.equal(maskSecrets('git@github.com:owner/repo.git https://example.com/a:b', values), 'git@github.com:owner/repo.git https://example.com/a:b');
  assert.equal(maskSecrets(masked, values), masked, 'masking twice changes nothing');
});

test('the hits of a text or a file are counted by variable, and nothing is found where nothing is', () => {
  const values = secretValues({ E2E_HTTP_USER: USER, E2E_HTTP_PASSWORD: PASSWORD, GH_TOKEN: 'ghs_fakeReadToken123' });
  const text = `curl https://${USER}:${PASSWORD}@dev.example\n${BASIC}\n${ENCODED}\nghs_fakeReadToken123`;
  assert.deepEqual(countSecrets(text, values), [{ name: 'E2E_HTTP_PASSWORD', count: 3 }, { name: 'GH_TOKEN', count: 1 }]);
  assert.deepEqual(countSecrets(Buffer.from(text), values), [{ name: 'E2E_HTTP_PASSWORD', count: 3 }, { name: 'GH_TOKEN', count: 1 }]);
  assert.deepEqual(countSecrets('nothing here', values), []);
});
