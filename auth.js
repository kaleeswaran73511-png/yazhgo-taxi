/* ==========================================================================
   YAZHGO TAXI — ADMIN AUTHENTICATION & SESSION TOKEN SECURITY
   Uses Node's built-in crypto (scryptSync + timingSafeEqual + HMAC-SHA256).
   ========================================================================== */

const crypto = require('crypto');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function getTokenSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ADMIN_SESSION_SECRET must be set in production.');
    }
    // Ephemeral per-process secret in local development only
    if (!global.__YAZHGO_DEV_SECRET) {
      global.__YAZHGO_DEV_SECRET = crypto.randomBytes(32).toString('hex');
    }
    return global.__YAZHGO_DEV_SECRET;
  }
  return secret;
}

function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash) return false;
  const parts = String(storedHash).split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(String(plainPassword), salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function verifyAdminCredentials(username, password) {
  const configuredUser = process.env.ADMIN_USERNAME || 'admin';
  const configuredHash = process.env.ADMIN_PASSWORD_HASH;
  const configuredPlain = process.env.ADMIN_PASSWORD;

  if (!username || !password) return false;

  const userBuf = Buffer.from(String(username).trim());
  const expectedUserBuf = Buffer.from(String(configuredUser).trim());
  if (userBuf.length !== expectedUserBuf.length || !crypto.timingSafeEqual(userBuf, expectedUserBuf)) {
    return false;
  }

  if (configuredHash) {
    return verifyPassword(password, configuredHash);
  }

  if (configuredPlain && process.env.NODE_ENV !== 'production') {
    const passBuf = Buffer.from(String(password));
    const expectedPassBuf = Buffer.from(String(configuredPlain));
    return passBuf.length === expectedPassBuf.length && crypto.timingSafeEqual(passBuf, expectedPassBuf);
  }

  return false;
}

function createSessionToken(username) {
  const secret = getTokenSecret();
  const payload = {
    sub: username,
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, sig] = parts;
  const secret = getTokenSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (payload.role !== 'admin') return null;
    return payload;
  } catch {
    return null;
  }
}

function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const payload = verifySessionToken(bearerToken);

  if (!payload) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized. Please log in as an administrator.'
    });
  }

  req.admin = payload;
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  verifyAdminCredentials,
  createSessionToken,
  verifySessionToken,
  requireAdminAuth
};
