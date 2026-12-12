const crypto = require('node:crypto');

const SECRET = process.env.TOKEN_SECRET || 'local-dev-secret-change-me';
const DEFAULT_TTL_SECONDS = 60 * 60 * 2; // 2 hours

function signToken(payload, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const data = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SECRET)
    .update(encoded)
    .digest('base64url');

  return `${encoded}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SECRET)
    .update(encoded)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

module.exports = {
  signToken,
  verifyToken
};
