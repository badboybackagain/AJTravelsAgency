// Isolated integration test. No .env, real database, owner credentials or system clipboard.
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const path = require('node:path');
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const random = () => randomBytes(32).toString('hex');
process.env.JWT_SECRET = random();
process.env.MAGIC_LINK_KEY = random();
const ownerId = 'cmx31fioq0000bom8tv04q1ak';
process.env.MAGIC_LINK_OWNER_ID = ownerId;
process.env.ADMIN_DEFAULT_EMAIL = 'legacy@example.test';
const proxyTest = process.argv.includes('--vercel');
if (proxyTest) {
  process.env.VERCEL = '1';
  process.env.NODE_ENV = 'production';
  process.env.DATABASE_URL = 'postgresql://localhost:1/isolated';
  delete process.env.MAGIC_LINK_OWNER_ID;
  delete process.env.MAGIC_LINK_KEY;
  require('dotenv').config = () => ({ parsed: {} });
}
const password = random();
const owner = {
  id: ownerId, email: 'admin@ajtravelspune.com', isActive: true, role: 'ADMIN',
  passwordHash: bcrypt.hashSync(password, 4),
};
const legacy = { ...owner, id: 'old-admin', email: 'legacy@example.test' };
const customerUser = { ...owner, id: 'customer', email: 'customer@example.test', role: 'CUSTOMER' };
const users = [owner, legacy, customerUser];
let row;
const db = {
  user: {
    findUnique: async ({ where }) => users.find(u => where.id ? u.id === where.id : u.email === where.email),
    create: async ({ data }) => {
      assert.equal(data.role, 'CUSTOMER');
      const user = { ...data, id: 'local-' + users.length, isActive: true };
      users.push(user);
      return user;
    },
  },
  localVehicle: { findMany: async () => [] },
  integrationSetting: {
    findUnique: async () => row,
    create: async ({ data }) => { row = data; },
    updateMany: async ({ where, data }) => {
      assert.equal(where.service, 'ADMIN_MAGIC_LOGIN');
      if (where.apiKey !== row.apiKey || where.isEnabled !== row.isEnabled) return { count: 0 };
      row = { ...row, ...data };
      return { count: 1 };
    },
  },
};
require.cache[require.resolve('../src/utils/prisma')] = { loaded: true, exports: db };

const app = proxyTest ? require('../src/app') : express();
if (!proxyTest) {
  app.use('/api/auth/magic', require('../src/middleware/magicLoginPrivacy'));
  app.use(express.json());
  app.use('/api/auth', require('../src/routes/authRoutes'));
  app.use('/api/packages', require('../src/routes/packageRoutes'));
  app.use('/api', (req, res) => res.json({ success: true, data: [], stats: {} }));
  app.use(require('../src/middleware/errorHandler').errorHandler);
  const dist = path.resolve(__dirname, '../../travel-agency/dist');
  app.use(express.static(dist));
  app.get('/admin/', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

async function proxyTests(origin) {
  assert.equal(app.get('trust proxy'), 1);
  const post = (path, body, ip) => fetch(origin + '/api/auth/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify(body),
  });
  const login = (ip, value = password) => post('login', { email: owner.email, password: value }, ip);
  const ip = '192.0.2.10';
  const response = await login(ip);
  assert.equal(response.status, 200);
  const { token } = (await response.json()).data;
  const headers = { Authorization: 'Bearer ' + token, 'X-Forwarded-For': ip };
  assert.equal((await fetch(origin + '/api/packages/admin', { headers })).status, 200);
  const status = await fetch(origin + '/api/auth/magic/status', { headers });
  assert.deepEqual((await status.json()).data, { configured: false });
  for (let i = 0; i < 10; i++) {
    const chain = '198.51.100.' + (i + 1) + ', ' + ip;
    assert.equal((await login(chain, 'wrong-password')).status, 401);
    assert.equal((await post('magic/redeem', { secret: 'invalid' }, chain)).status, 401);
  }
  assert.equal((await login(ip)).status, 429);
  assert.equal((await post('magic/redeem', { secret: 'invalid' }, ip)).status, 429);
  assert.equal((await login('192.0.2.11')).status, 200);
  assert.equal((await post('magic/redeem', { secret: 'invalid' }, '192.0.2.11')).status, 401);
  console.log('PASS Vercel proxy, independent client limits, spoofed prefix, password access with magic disabled');
}

async function apiTests(origin) {
  const call = (route, token, body = {}) => fetch(origin + '/api/auth/' + route, {
    method: 'POST', headers: {
      'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }),
    }, body: JSON.stringify(body),
  });
  const malformed = await fetch(origin + '/api/auth/magic/redeem', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad input',
  });
  assert.equal(malformed.status, 400);
  assert.ok(!(await malformed.text()).includes('bad input'));
  const get = (route, session) => fetch(origin + '/api/' + route, {
    headers: { Authorization: 'Bearer ' + session },
  });
  const access = async session => (await get('packages/admin', session)).status;
  const login = email => call('login', null, { email, password });
  const normal = await login(owner.email);
  assert.equal(normal.status, 200);
  const { token } = (await normal.json()).data;
  const claims = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(claims.exp - claims.iat, 28800);
  assert.equal(await access(token), 200);
  const initial = await (await get('auth/magic/status', token)).json();
  assert.deepEqual(initial, { success: true, data: { enabled: false } });
  assert.equal((await login(legacy.email)).status, 401);
  assert.equal((await call('login', null, { email: owner.email, password: 'invalid' })).status, 401);
  const customer = (await (await login(customerUser.email)).json()).data.token;
  assert.equal(await access(customer), 403);
  assert.equal((await get('auth/me', customer)).status, 200);
  const oldSession = (id, expiry = '8h') => jwt.sign({ userId: id, role: 'ADMIN' },
    process.env.JWT_SECRET, { expiresIn: expiry });
  const other = oldSession(legacy.id);
  assert.equal(await access(other), 401);
  assert.equal(await access(oldSession(owner.id, -1)), 401);
  assert.equal(await access(oldSession('missing')), 401);
  const newUser = { email: 'new@example.test', password, role: 'ADMIN' };
  assert.equal((await call('register', token, newUser)).status, 422);
  assert.equal(users.length, 3);
  const signup = await call('signup', null, newUser);
  assert.equal(signup.status, 201);
  assert.equal((await signup.json()).data.user.role, 'CUSTOMER');
  assert.equal((await call('register', token, {
    email: 'managed@example.test', password, role: 'CUSTOMER',
  })).status, 201);
  console.log('PASS owner password, eight-hour JWT, protected package API, owner-only registration rules and customer access');
  for (const action of ['generate', 'copy', 'regenerate', 'disable']) {
    assert.equal((await call('magic/' + action)).status, 401);
    assert.equal((await call('magic/' + action, customer)).status, 403);
    assert.equal((await call('magic/' + action, other)).status, 401);
  }
  const manage = action => call('magic/' + action, token);
  const copy = async () => (await (await manage('copy')).json()).data.secret;
  const redeem = secret => call('magic/redeem', null, { secret });
  assert.equal((await manage('generate')).status, 200);
  assert.equal((await manage('generate')).status, 409);
  const secret = await copy();
  assert.equal(Buffer.from(secret, 'base64url').length, 32);
  assert.ok(secret === await copy());
  assert.ok(!JSON.stringify(row).includes(secret));
  let magicSession;
  for (let i = 0; i < 3; i++) {
    const response = await redeem(secret);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control'), /no-store/);
    magicSession = (await response.json()).data.token;
    assert.equal(await access(magicSession), 200);
    const claims = jwt.verify(magicSession, process.env.JWT_SECRET);
    assert.equal(claims.exp - claims.iat, 28800);
    assert.equal(claims.userId, owner.id);
    assert.equal(claims.role, 'ADMIN');
  }
  const before = { ...owner };
  for (const change of [{ isActive: false }, { role: 'CUSTOMER' }, { email: 'changed@example.test' }, { id: 'replacement' }]) {
    Object.assign(owner, change);
    for (const session of [token, magicSession]) {
      assert.equal(await access(session), 401);
      assert.equal((await get('auth/me', session)).status, 401);
    }
    assert.equal((await manage('copy')).status, 401);
    Object.assign(owner, before);
  }
  console.log('PASS existing JWT rejection after deactivation, role, email or identity changes');
  owner.isActive = false;
  assert.equal((await login(owner.email)).status, 401);
  assert.equal((await redeem(secret)).status, 401);
  owner.isActive = true;
  owner.role = 'CUSTOMER';
  assert.equal((await redeem(secret)).status, 401);
  owner.role = 'ADMIN';
  await manage('regenerate');
  assert.equal((await redeem(secret)).status, 401);
  const next = await copy();
  assert.equal((await redeem(next)).status, 200);
  await manage('disable');
  assert.equal(row.apiKey, null);
  assert.equal((await redeem(next)).status, 401);
  assert.equal((await manage('copy')).status, 409);
  assert.equal((await redeem('invalid')).status, 401);
  for (let i = 0; i < 6; i++) await redeem('invalid');
  assert.equal((await redeem('invalid')).status, 429);
  console.log('PASS owner authorization, storage, reuse, JWT lifetime, inactive users, rotation, disable, throttling');
}

async function browserTests(origin) {
  const browser = await require('playwright-core').chromium.launch({ channel: 'msedge' });
  try {
    async function newPage() {
      const context = await browser.newContext();
      await context.route('**/*', route => new URL(route.request().url()).origin === origin
        ? route.continue() : route.fulfill({ body: '' }));
      // Keep this temporary test link off the real clipboard.
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { value: {
          write: async items => { window.testCopy = await (await items[0].getType('text/plain')).text(); },
          writeText: async value => { window.testCopy = value; },
        } });
      });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      page.on('dialog', dialog => dialog.accept());
      return page;
    }
    const page = await newPage();
    const press = name => page.getByRole('button', { name, exact: true }).click();
    const copy = async () => {
      await page.evaluate(() => { window.testCopy = ''; });
      await press('Copy Link');
      await page.waitForFunction(() => !!window.testCopy);
      return page.evaluate(() => window.testCopy);
    };
    await page.goto(origin + '/admin/');
    await page.fill('[name=admin_login_user]', owner.email);
    await page.fill('[name=admin_login_pass]', password);
    await page.click('.btn-admin-submit');
    await press('Generate Link');
    const link = await copy();
    assert.ok(link === await copy());
    await press('Logout');
    await page.waitForSelector('.admin-login-form');
    for (const p of [page, await newPage()]) {
      const seen = [];
      p.on('request', request => seen.push(request.url(), request.headers().referer || ''));
      const response = await p.goto(link);
      assert.match(response.headers()['x-robots-tag'], /noindex/);
      assert.equal(response.headers()['referrer-policy'], 'no-referrer');
      await p.waitForSelector('.magic-login');
      assert.ok(p.url() === origin + '/admin/');
      assert.ok(!seen.some(value => value.includes(link.split('#')[1])));
    }
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.locator('.magic-login').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll('button')].every(b => b.getBoundingClientRect().right <= innerWidth)));
    }
    await press('Regenerate Link');
    await page.getByText('New link ready to copy.').waitFor();
    const rotated = await copy();
    assert.ok(rotated !== link);
    const guest = await newPage();
    for (const invalid of [link, origin + '/api/auth/magic/open#invalid']) {
      await guest.goto(invalid);
      await guest.getByText('This link is invalid or unavailable.').waitFor();
      assert.ok(!guest.url().includes('#'));
    }
    await guest.goto(rotated);
    await guest.waitForSelector('.magic-login');
    await press('Disable Link');
    await page.getByText('Generate Link', { exact: true }).waitFor();
    const disabled = await newPage();
    await disabled.goto(rotated);
    await disabled.getByText('This link is invalid or unavailable.').waitFor();
    console.log('PASS password login, controls, logout, reuse, private window, URL cleanup, responsive layout, rotation and revocation');
  } finally { await browser.close(); }
}

(async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    if (proxyTest) await proxyTests(origin);
    else if (process.argv.includes('--browser')) await browserTests(origin);
    else await apiTests(origin);
  } finally { server.close(); server.closeAllConnections(); }
})().catch(err => {
  // Browser navigation errors may contain a live fragment, so report only test line numbers.
  console.error(err.name, err.stack.split('\n').filter(line => line.includes('magicLogin.test.js:')).join('\n'));
  process.exitCode = 1;
});
