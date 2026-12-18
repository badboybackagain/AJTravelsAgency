const crypto = require('node:crypto');
const prisma = require('../utils/prisma');
const { AppError } = require('../middleware/errorHandler');

// One dedicated integration row. No WhatsApp configuration or notification fields are used.
const where = { service: 'ADMIN_MAGIC_LOGIN' };
const { ownerId, isActiveOwner } = require('../config/adminOwner');
const keyHex = process.env.MAGIC_LINK_KEY;
const key = /^[a-f\d]{64}$/i.test(keyHex || '') ? Buffer.from(keyHex, 'hex') : null;
const configured = Boolean(key && process.env.MAGIC_LINK_OWNER_ID?.trim() === ownerId);

async function activeOwner() {
  if (!configured) return null;
  const user = await prisma.user.findUnique({
    where: { id: ownerId },
    select: { id: true, name: true, email: true, phone: true, role: true, isActive: true },
  });
  return isActiveOwner(user) ? user : null;
}

function digest(secret) {
  return crypto.createHmac('sha256', key).update('admin-link:' + ownerId + ':').update(secret).digest();
}

function seal() {
  const secret = crypto.randomBytes(32).toString('base64url');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(ownerId));
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return JSON.stringify({
    ownerId, hash: digest(secret).toString('hex'), iv: iv.toString('hex'),
    tag: cipher.getAuthTag().toString('hex'), ciphertext: ciphertext.toString('hex'),
  });
}

function unseal(record) {
  const cipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(record.iv, 'hex'));
  cipher.setAAD(Buffer.from(ownerId));
  cipher.setAuthTag(Buffer.from(record.tag, 'hex'));
  return cipher.update(record.ciphertext, 'hex', 'utf8') + cipher.final('utf8');
}

const read = () => prisma.integrationSetting.findUnique({
  where, select: { apiKey: true, isEnabled: true },
});

async function redeem(secret) {
  if (!configured || typeof secret !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return null;
  const row = await read();
  if (!row?.isEnabled || !row.apiKey) return null;
  const record = JSON.parse(row.apiKey);
  if (record.ownerId !== ownerId ||
      !crypto.timingSafeEqual(digest(secret), Buffer.from(record.hash, 'hex'))) return null;
  return activeOwner();
}

async function manage(userId, action) {
  if (!configured && action === 'status') return { configured: false };
  if (!configured || userId !== ownerId || !(await activeOwner())) {
    if (action === 'status') return { enabled: null };
    throw new AppError('Owner access required.', 403);
  }
  const row = await read();
  const enabled = Boolean(row?.isEnabled);
  if (action === 'status') return { enabled };
  if (action === 'copy' && enabled) {
    const record = JSON.parse(row.apiKey);
    if (record.ownerId === ownerId) return { secret: unseal(record) };
  }
  const conflict = new AppError('Link status changed. Refresh the dashboard.', 409);
  const validActions = enabled ? ['regenerate', 'disable'] : ['generate'];
  if (!validActions.includes(action)) throw conflict;
  const data = action === 'disable'
    ? { isEnabled: false, apiKey: null }
    : { isEnabled: true, apiKey: seal() };
  if (row) {
    // Compare-and-swap prevents simultaneous requests overwriting a rotation or revocation.
    const result = await prisma.integrationSetting.updateMany({
      where: { ...where, isEnabled: enabled, apiKey: row.apiKey }, data,
    });
    if (!result.count) throw conflict;
  } else {
    try {
      await prisma.integrationSetting.create({ data: { ...where, ...data, provider: 'AJ_ADMIN', apiUrl: null } });
    } catch (err) {
      if (err.code === 'P2002') throw conflict;
      throw err;
    }
  }
  return { enabled: data.isEnabled };
}

module.exports = { redeem, manage };
