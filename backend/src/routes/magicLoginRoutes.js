const router = require('express').Router();
const { randomBytes } = require('node:crypto');
const rateLimit = require('express-rate-limit');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { AppError } = require('../middleware/errorHandler');
const { createLoginSession } = require('../controllers/authController');
const { manage, redeem } = require('../services/magicLoginService');

// An isolated page avoids the SPA's analytics, external assets and route tracking.
// The fragment never travels in the HTTP request target. Clear it before any fetch.
router.get('/open', (req, res) => {
  const nonce = randomBytes(16).toString('base64');
  res.set('Content-Security-Policy',
    `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
  res.type('html').send(`<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>AJ Travels | Admin sign in</title></head><body>
    <p role="status">Signing in…</p>
    <script nonce="${nonce}">
      let attempt = 0;
      async function signIn() {
        const current = ++attempt;
        const secret = location.hash.slice(1);
        history.replaceState(null, '', location.pathname);
        document.querySelector('p').textContent = 'Signing in…';
        try {
          const response = await fetch('/api/auth/magic/redeem', {
            method: 'POST', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret })
          });
          if (current !== attempt) return;
          if (!response.ok) {
            document.querySelector('p').textContent = response.status === 429
              ? 'Too many attempts. Try again later.' : 'This link is invalid or unavailable.';
            return;
          }
          const { token, user } = (await response.json()).data;
          if (current !== attempt) return;
          localStorage.setItem('adminEmail', user.email);
          localStorage.setItem('adminUser', JSON.stringify(user));
          localStorage.setItem('adminToken', token);
          location.replace('/admin/');
        } catch {
          document.querySelector('p').textContent = 'Unable to sign in. Try again later.';
        }
      }
      window.addEventListener('hashchange', signIn);
      signIn();
    </script></body></html>`);
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true,
  standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Try again later.' },
});

router.post('/redeem', limiter, async (req, res) => {
  try {
    const user = req.is('application/json') && await redeem(req.body?.secret);
    if (!user) return res.status(401).json({ success: false, message: 'Invalid login link.' });
    res.json({ success: true, data: createLoginSession(user) });
  } catch {
    res.status(503).json({ success: false, message: 'Sign-in unavailable.' });
  }
});

async function management(req, res) {
  try {
    const data = await manage(req.user.userId, req.params.action || 'status');
    res.json({ success: true, data });
  } catch (err) {
    // Never pass storage errors, request bodies or token material to general logging.
    const expected = err instanceof AppError;
    res.status(expected ? err.statusCode : 503).json({
      success: false, message: expected ? err.message : 'Link management unavailable.',
    });
  }
}

router.get('/status', auth, adminOnly, management);
router.post('/:action(generate|copy|regenerate|disable)', auth, adminOnly, management);

module.exports = router;
