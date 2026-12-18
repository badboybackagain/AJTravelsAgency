// JWT Authentication Middleware
// Verifies the Authorization: Bearer <token> header

const jwt = require('jsonwebtoken');
const prisma = require('../utils/prisma');
const { isActiveOwner } = require('../config/adminOwner');
const { AppError } = require('./errorHandler');

const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Please provide a valid token.', 401);
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      throw new AppError('Authentication token is missing.', 401);
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded.userId !== 'string' || !decoded.userId || !['ADMIN', 'CUSTOMER'].includes(decoded.role)) {
      throw new AppError('Invalid session. Please log in again.', 401);
    }

    // Recheck on every request so a valid signature cannot outlive account access.
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, role: true, isActive: true },
    });
    if (!user?.isActive || user.role !== decoded.role || (user.role === 'ADMIN' && !isActiveOwner(user))) {
      throw new AppError('Session no longer authorized. Please log in again.', 401);
    }
    req.user = { ...decoded, id: user.id, userId: user.id, email: user.email, role: user.role };
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token. Please log in again.', 401));
    }
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token expired. Please log in again.', 401));
    }
    next(err);
  }
};

module.exports = auth;
