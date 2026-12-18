// Both identifiers must match the same active account. Password login does not
// depend on the optional magic-link encryption key.
const ownerId = process.env.MAGIC_LINK_OWNER_ID?.trim();
const ownerEmail = process.env.ADMIN_DEFAULT_EMAIL?.trim().toLowerCase();

function isActiveOwner(user) {
  return Boolean(ownerId && ownerEmail && user?.isActive && user.role === 'ADMIN' &&
    user.id === ownerId && user.email.toLowerCase() === ownerEmail);
}

module.exports = { ownerId, isActiveOwner };
