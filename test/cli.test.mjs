import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../cli.js';

function fake(result = { data: { ok: true }, error: null }) {
  const calls = [];
  const area = (name) => new Proxy({}, { get: (_, m) => (...a) => { calls.push([name, m, ...a]); return Promise.resolve(result); } });
  return { calls, client: { emails: area('emails'), domains: area('domains'), apiKeys: area('apiKeys'), receiving: area('receiving'), webhooks: area('webhooks'), whoami: () => Promise.resolve(result), usage: () => Promise.resolve(result) } };
}

test('send maps flags to the API body', async () => {
  const f = fake(); const out = [];
  const code = await run(['send', '--from', 'a@x.test', '--to', 'b@y.test,c@y.test', '--subject', 'Hi', '--text', 'yo', '--at', 'in 1 hour', '--reply-to', 'r@y.test'], { client: f.client, out: (s) => out.push(s) });
  assert.equal(code, 0);
  const [, method, body] = f.calls[0];
  assert.equal(method, 'send');
  assert.deepEqual(body.to, ['b@y.test', 'c@y.test']);
  assert.equal(body.scheduled_at, 'in 1 hour');
  assert.deepEqual(body.reply_to, ['r@y.test']);
});

test('subcommands route, and API errors exit 1 with the reason', async () => {
  const f = fake({ data: null, error: { type: 'not_found', message: 'No email', status: 404 } }); const errs = [];
  assert.equal(await run(['emails', 'cancel', 'e1'], { client: f.client, err: (s) => errs.push(s) }), 1);
  assert.deepEqual(f.calls[0].slice(0, 3), ['emails', 'cancel', 'e1']);
  assert.match(errs[0], /not_found: No email/);
});

test('keys create --sending --domain makes a domain-locked sending key', async () => {
  const f = fake();
  await run(['keys', 'create', 'shop', '--sending', '--domain', 'd1'], { client: f.client, out: () => {} });
  assert.deepEqual(f.calls[0][2], { name: 'shop', permission: 'sending', domain_id: 'd1' });
});

test('missing required flags and unknown commands fail clearly', async () => {
  const f = fake(); const errs = [];
  await assert.rejects(run(['send', '--to', 'b@y.test'], { client: f.client }), /Missing --from/);
  assert.equal(await run(['nope'], { client: f.client, err: (s) => errs.push(s) }), 2);
});

test('keys revoke calls apiKeys.remove', async () => {
  const f = fake({ data: null, error: null }); const out = [];
  assert.equal(await run(['keys', 'revoke', 'k1'], { client: f.client, out: (s) => out.push(s) }), 0);
  assert.deepEqual(f.calls[0], ['apiKeys', 'remove', 'k1']);
  assert.equal(out[0], 'Done.');
});
