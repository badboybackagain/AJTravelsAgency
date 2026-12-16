// ============================================================
// Packages Routes — Public & Admin Unified Endpoints
// ============================================================

const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const {
  listPublicPackages,
  getPublicPackageBySlug,
  listAdminPackages,
  createPackage,
  updatePackage,
  deletePackage,
} = require('../controllers/packageController');

// Admin endpoints (must be before /:slug)
router.get('/admin', auth, adminOnly, listAdminPackages);
router.post('/admin', auth, adminOnly, createPackage);
router.put('/admin/:id', auth, adminOnly, updatePackage);
router.delete('/admin/:id', auth, adminOnly, deletePackage);

// Public endpoints
router.get('/', listPublicPackages);
router.get('/:slug', getPublicPackageBySlug);

module.exports = router;
