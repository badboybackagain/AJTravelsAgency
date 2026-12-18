const express = require('express');
const privacy = express.Router();

// Apply privacy headers even to rejected sign-ins and keep malformed secrets out of errors.
privacy.use((req, res, next) => {
  res.set({
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
  });
  next();
}, express.json({ limit: '1kb' }), (err, req, res, next) => {
  res.status(400).json({ success: false, message: 'Invalid sign-in request.' });
});

module.exports = privacy;
