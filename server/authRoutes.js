import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';

const router = express.Router();
const DATA_DIR = path.resolve(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, '[]', 'utf8');
  }
}

function readUsers() {
  try {
    ensureStore();
  } catch {
    // Store unreachable (e.g. read-only serverless filesystem): no users.
    return [];
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUsers(users) {
  try {
    ensureStore();
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
  } catch {
    // Read-only filesystem (e.g. Vercel serverless): fail explicitly so the
    // API can answer 503 instead of crashing the route with a 500.
    const err = new Error('User store is not writable on this deployment');
    err.code = 'STORE_UNAVAILABLE';
    throw err;
  }
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

function sanitizeUser(u) {
  const { passwordHash: _ph, resetCode: _rc, resetExpiresAt: _re, ...safe } = u;
  return safe;
}

router.post('/register', (req, res) => {
  const {
    name,
    emailOrPhone,
    password,
    referenceNo = '',
    city = 'Lahore',
    provider = 'LESCO',
    lastMeterReading = 12500,
    lastMonthBillPKR = 4200,
  } = req.body || {};

  const key = String(emailOrPhone || '').trim().toLowerCase();
  if (!key || !password || String(password).length < 6) {
    return res.status(400).json({ error: 'Valid email/phone and password (min 6 chars) required.' });
  }
  if (key === 'ahmed@gridwise.pk') {
    return res.status(409).json({ error: 'This email is reserved for the demo account.' });
  }

  const users = readUsers();
  if (users.some((u) => u.emailOrPhone.toLowerCase() === key)) {
    return res.status(409).json({ error: 'An account with this email/phone already exists.' });
  }

  const newUser = {
    id: `u-${crypto.randomUUID()}`,
    name: String(name || 'Home User').trim(),
    emailOrPhone: String(emailOrPhone).trim(),
    passwordHash: hashPassword(password),
    referenceNo: String(referenceNo || 'REF-0001').trim(),
    city,
    provider,
    lastMonthUnits: 0,
    lastMonthBillPKR: Number(lastMonthBillPKR) || 0,
    lastMeterReading: Number(lastMeterReading) || 0,
    history: [],
    isDemo: false,
    createdAt: new Date().toISOString(),
  };

  users.unshift(newUser);
  writeUsers(users);

  return res.status(201).json({
    ok: true,
    user: sanitizeUser(newUser),
    token: crypto.randomBytes(24).toString('hex'),
  });
});

router.post('/login', (req, res) => {
  const { emailOrPhone, password } = req.body || {};
  const key = String(emailOrPhone || '').trim().toLowerCase();
  if (!key || !password) {
    return res.status(400).json({ error: 'Email/phone and password are required.' });
  }

  const users = readUsers();
  const matched = users.find(
    (u) => u.emailOrPhone.toLowerCase() === key || (u.referenceNo || '').toLowerCase() === key
  );

  if (!matched || !verifyPassword(password, matched.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email/phone or password.' });
  }

  return res.json({
    ok: true,
    user: sanitizeUser(matched),
    token: crypto.randomBytes(24).toString('hex'),
  });
});

router.post('/forgot-password', (req, res) => {
  const { emailOrPhone } = req.body || {};
  const key = String(emailOrPhone || '').trim().toLowerCase();
  if (!key) {
    return res.status(400).json({ error: 'Please enter your registered email or phone.' });
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.emailOrPhone.toLowerCase() === key);
  if (idx === -1) {
    return res.status(404).json({ error: 'No registered account found for that email/phone.' });
  }

  const code = String(crypto.randomInt(100000, 999999));
  users[idx].resetCode = code;
  users[idx].resetExpiresAt = Date.now() + 15 * 60 * 1000;
  writeUsers(users);

  return res.json({
    ok: true,
    message: '6-digit reset code generated (valid for 15 minutes).',
    devResetCode: code,
  });
});

router.post('/reset-password', (req, res) => {
  const { emailOrPhone, code, newPassword } = req.body || {};
  const key = String(emailOrPhone || '').trim().toLowerCase();
  if (!key || !code || !newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'Email/phone, 6-digit code, and new password (min 6 chars) required.' });
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.emailOrPhone.toLowerCase() === key);
  if (idx === -1) {
    return res.status(404).json({ error: 'Account not found.' });
  }

  const user = users[idx];
  if (!user.resetCode || user.resetCode !== String(code).trim()) {
    return res.status(400).json({ error: 'Invalid reset code.' });
  }
  if (!user.resetExpiresAt || Date.now() > user.resetExpiresAt) {
    return res.status(400).json({ error: 'Reset code has expired. Please request a new one.' });
  }

  user.passwordHash = hashPassword(newPassword);
  delete user.resetCode;
  delete user.resetExpiresAt;
  writeUsers(users);

  return res.json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
});

router.post('/change-password', (req, res) => {
  const { userId, currentPassword, newPassword } = req.body || {};
  if (!userId || !currentPassword || !newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'Current password and new password (min 6 chars) required.' });
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    return res.status(404).json({ error: 'Account not found.' });
  }
  if (!verifyPassword(currentPassword, users[idx].passwordHash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  users[idx].passwordHash = hashPassword(newPassword);
  writeUsers(users);
  return res.json({ ok: true });
});

router.delete('/account/:userId', (req, res) => {
  const { userId } = req.params;
  const users = readUsers();
  const filtered = users.filter((u) => u.id !== userId);
  writeUsers(filtered);
  return res.json({ ok: true });
});

router.post('/record-bill', (req, res) => {
  const { userId, entry } = req.body || {};
  if (!userId || !entry) {
    return res.status(400).json({ error: 'Missing userId or entry' });
  }
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    return res.status(404).json({ error: 'User not found' });
  }
  const newEntry = { ...entry, id: `bill-${Date.now()}` };
  users[idx].lastMonthUnits = entry.units;
  users[idx].lastMonthBillPKR = entry.billPKR;
  users[idx].lastMeterReading = entry.currReading;
  users[idx].history = [newEntry, ...(users[idx].history || [])].slice(0, 12);
  writeUsers(users);
  return res.json({ ok: true, user: sanitizeUser(users[idx]) });
});

export default router;
