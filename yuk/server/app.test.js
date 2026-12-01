import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { validateInitData } from './telegram.js';

async function setup() {
  const app = createApp({ db: openDb(':memory:'), botToken: 't', devAuth: true });
  const server = app.listen(0);
  const base = `http://localhost:${server.address().port}/api`;
  const call = async (uid, method, url, body) => {
    const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json', 'x-dev-user': uid },
      body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };
  return { call, close: () => server.close() };
}

test('to‘liq oqim: yuk → taklif → qabul → reys', async () => {
  const { call, close } = await setup();
  await call(1, 'POST', '/profile', { role: 'dispatcher', inn: '123456789' });
  await call(2, 'POST', '/profile', { role: 'driver' });
  const load = (await call(1, 'POST', '/loads', { from_city: 'Toshkent', to_city: 'Samarqand', price: 100 })).body;
  assert.equal((await call(2, 'GET', '/loads')).body.length, 1);
  assert.equal((await call(2, 'POST', `/loads/${load.id}/offers`, { price: 90 })).status, 201);
  const offers = (await call(1, 'GET', `/loads/${load.id}`)).body.offers;
  assert.equal(offers.length, 1);
  assert.equal((await call(1, 'POST', `/offers/${offers[0].id}/accept`)).status, 200);
  assert.equal((await call(2, 'POST', `/loads/${load.id}/status`, { status: 'delivered' })).status, 400);
  assert.equal((await call(2, 'POST', `/loads/${load.id}/status`, { status: 'in_transit' })).status, 200);
  assert.equal((await call(2, 'POST', `/loads/${load.id}/status`, { status: 'delivered' })).status, 200);
  close();
});

test('ruxsatlar va validatsiya', async () => {
  const { call, close } = await setup();
  await call(1, 'POST', '/profile', { role: 'dispatcher' });
  await call(2, 'POST', '/profile', { role: 'driver' });
  assert.equal((await call(2, 'POST', '/loads', { from_city: 'a', to_city: 'b' })).status, 403);
  assert.equal((await call(1, 'POST', '/profile', { role: 'driver', inn: '12' })).status, 400);
  assert.equal((await call(3, 'GET', '/vehicles')).status, 403);
  close();
});

test('initData imzosi tekshiriladi', () => {
  const token = '123:ABC';
  const user = JSON.stringify({ id: 5, first_name: 'A' });
  const p = new URLSearchParams({ user, auth_date: String(Math.floor(Date.now() / 1000)) });
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  p.set('hash', crypto.createHmac('sha256', secret).update(check).digest('hex'));
  assert.equal(validateInitData(p.toString(), token).id, 5);
  assert.equal(validateInitData(p.toString(), 'boshqa:token'), null);
});
