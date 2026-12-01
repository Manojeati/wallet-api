const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../src/server');

let server;
let baseUrl;

test.before(async () => {
  server = createServer();
  await new Promise(resolve => server.listen(0, resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

test.after(async () => new Promise(resolve => server.close(resolve)));

async function request(path, options = {}) {
  const response = await fetch(baseUrl + path, {
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  return { status: response.status, body: await response.json() };
}

async function account() {
  const result = await request('/accounts', { method: 'POST', body: '{}' });
  assert.equal(result.status, 201);
  return result.body.id;
}

test('transfers funds between accounts and updates both balances', async () => {
  const source = await account();
  const destination = await account();
  await request(`/accounts/${source}/deposits`, { method: 'POST', body: JSON.stringify({ amount: 1000 }) });

  const transfer = await request('/transfers', {
    method: 'POST', body: JSON.stringify({ fromAccountId: source, toAccountId: destination, amount: 375 })
  });

  assert.equal(transfer.status, 200);
  assert.equal(transfer.body.fromBalance, 625);
  assert.equal(transfer.body.toBalance, 375);
  assert.deepEqual((await request(`/accounts/${source}/balance`)).body, { id: source, balance: 625 });
  assert.deepEqual((await request(`/accounts/${destination}/balance`)).body, { id: destination, balance: 375 });
});

test('refuses a transfer that would overdraw the source account', async () => {
  const source = await account();
  const destination = await account();
  await request(`/accounts/${source}/deposits`, { method: 'POST', body: JSON.stringify({ amount: 100 }) });

  const transfer = await request('/transfers', {
    method: 'POST', body: JSON.stringify({ fromAccountId: source, toAccountId: destination, amount: 101 })
  });

  assert.equal(transfer.status, 409);
  assert.equal(transfer.body.error, 'INSUFFICIENT_FUNDS');
  assert.equal((await request(`/accounts/${source}/balance`)).body.balance, 100);
  assert.equal((await request(`/accounts/${destination}/balance`)).body.balance, 0);
});

test('repeating an idempotent transfer does not move money twice', async () => {
  const source = await account();
  const destination = await account();
  await request(`/accounts/${source}/deposits`, { method: 'POST', body: JSON.stringify({ amount: 50 }) });
  const options = {
    method: 'POST',
    headers: { 'Idempotency-Key': 'transfer-1' },
    body: JSON.stringify({ fromAccountId: source, toAccountId: destination, amount: 20 })
  };
  await request('/transfers', options);
  await request('/transfers', options);
  assert.equal((await request(`/accounts/${source}/balance`)).body.balance, 30);
  assert.equal((await request(`/accounts/${destination}/balance`)).body.balance, 20);
});
