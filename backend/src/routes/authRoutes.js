const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { login, register, registerCustomer, me } = require('../controllers/authController');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

router.use('/magic', require('./magicLoginRoutes'));

// POST /api/auth/login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again later.' },
});
router.post('/login', loginLimiter, login);

// POST /api/auth/signup & /register-customer
router.post('/signup', registerCustomer);
router.post('/register-customer', registerCustomer);

// POST /api/auth/register — Admin creates other users
router.post('/register', auth, adminOnly, register);

// GET /api/auth/me
router.get('/me', auth, me);

module.exports = router;
