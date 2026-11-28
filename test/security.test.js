// Client address and PIN lockout.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.TRUST_PROXY = '1';
process.env.CLERK_PINS = 'Raju:482913,Sita:771204';
const sec = await import('../server/security.js');
const req = (ip, xff, pin) => ({ socket: { remoteAddress: ip }, headers: { ...(xff ? { 'x-forwarded-for': xff } : {}), ...(pin ? { 'x-agent-pin': pin } : {}) } });

test('behind one proxy, the client is the last X-Forwarded-For hop (not spoofable)', () => {
  assert.equal(sec.clientIp(req('10.0.0.1', '6.6.6.6, 203.0.113.9')), '203.0.113.9');
  assert.equal(sec.clientIp(req('10.0.0.1', '')), '10.0.0.1');
});

test('per-clerk PINs identify the clerk', () => {
  sec._resetAuthForTests();
  assert.deepEqual(sec.auth(req('1.1.1.1', '1.1.1.1', '771204')).clerk, 'Sita');
  assert.equal(sec.auth(req('1.1.1.1', '1.1.1.1', '')).ok, false);
});

test('five wrong PINs lock one address; others are unaffected', () => {
  sec._resetAuthForTests();
  for (let i = 0; i < 5; i++) assert.equal(sec.auth(req('10.0.0.1', '2.2.2.2', `11111${i}`)).ok, false);
  const r = sec.auth(req('10.0.0.1', '2.2.2.2', '482913'));
  assert.equal(r.ok, false);
  assert.ok(r.locked > 0);
  assert.equal(sec.auth(req('10.0.0.1', '3.3.3.3', '482913')).ok, true);
});

test('a flood of wrong PINs from many addresses locks out everyone not recently logged in', () => {
  sec._resetAuthForTests();
  assert.equal(sec.auth(req('10.0.0.1', '9.9.9.9', '482913')).ok, true); // a clerk logged in earlier
  for (let i = 0; i < 51; i++) sec.auth(req('10.0.0.1', `5.5.${i}.1`, '000000'));
  assert.equal(sec.auth(req('10.0.0.1', '7.7.7.7', '482913')).ok, false); // new address: locked
  assert.equal(sec.auth(req('10.0.0.1', '9.9.9.9', '482913')).ok, true); // known clerk: still works
});
