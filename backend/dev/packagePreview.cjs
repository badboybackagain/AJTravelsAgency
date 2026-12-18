// Mounted only by Vite's opt-in development server. No database credentials needed.
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const controller = require('../src/controllers/packageController');
const { errorHandler } = require('../src/middleware/errorHandler');
const adminOnly = require('../src/middleware/adminOnly');

const file = path.resolve(__dirname, '../../scratch/local-packages.json');
function read() {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function save(rows) {
  fs.writeFileSync(file + '.tmp', JSON.stringify(rows, null, 2));
  fs.renameSync(file + '.tmp', file);
}
const table = {
  findMany({ where }) {
    return read().filter(row => where.isActive === undefined || row.isActive === where.isActive);
  },
  findUnique({ where }) {
    return read().find(row => row.id === where.id);
  },
  create({ data }) {
    const row = { ...data, id: 'preview-' + randomUUID(), createdAt: new Date(), updatedAt: new Date() };
    save([...read(), row]);
    return row;
  },
  update({ where, data }) {
    const rows = read();
    const row = rows.find(item => item.id === where.id);
    Object.assign(row, data, { updatedAt: new Date() });
    save(rows);
    return row;
  },
  delete({ where }) {
    save(read().filter(row => row.id !== where.id));
  },
};

async function authenticate(req, res, next) {
  try {
    const result = await fetch('http://localhost:3001/api/auth/me', {
      headers: { authorization: req.headers.authorization || '' }, redirect: 'error',
    });
    if (!result.ok) return res.status(result.status).json({ message: 'Admin sign-in required.' });
    req.user = (await result.json()).data;
    next();
  } catch (err) { next(err); }
}

module.exports = function packagePreview() {
  const app = express();
  app.locals.packageTable = table;
  app.use((req, res, next) => {
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
        !['localhost', '127.0.0.1', '::1'].includes(req.hostname)) return res.sendStatus(403);
    res.set('Cache-Control', 'no-store');
    res.set('X-Package-Source', 'local-preview');
    next();
  });
  app.use(express.json());
  app.use('/admin', authenticate, adminOnly);
  app.get('/admin', controller.listAdminPackages);
  app.post('/admin', controller.createPackage);
  app.put('/admin/:id', controller.updatePackage);
  app.delete('/admin/:id', controller.deletePackage);
  app.get('/', controller.listPublicPackages);
  app.get('/:slug', controller.getPublicPackageBySlug);
  app.use(errorHandler);
  return app;
};
