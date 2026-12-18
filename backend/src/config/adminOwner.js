// AJ Travels has one authorized account. A stale seed email or a magic-link
// configuration change must never transfer administrative rights.
const ownerId = 'cmx31fioq0000bom8tv04q1ak';
const ownerEmail = 'admin@ajtravelspune.com';

function isActiveOwner(user) {
  return Boolean(user?.isActive && user.role === 'ADMIN' &&
    user.id === ownerId && user.email?.toLowerCase() === ownerEmail);
}

module.exports = { ownerId, isActiveOwner };
