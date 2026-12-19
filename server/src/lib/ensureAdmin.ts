import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { logger } from './logger.js';

/**
 * Self-heal the admin account on boot so the DB this server connects to always
 * has a usable admin — the #1 cause of a working-local / broken-prod admin login
 * is the prod DB simply never getting an admin seeded.
 *
 * - If ADMIN_EMAIL account is missing: create it as admin (needs ADMIN_PASSWORD).
 * - If it exists but role !== 'admin': promote it (password untouched).
 * - If it exists and is already admin: do nothing (does NOT reset the password).
 *
 * Reads env lazily at call time (after config/env has loaded).
 */
export async function ensureAdmin(): Promise<void> {
  const email = (process.env['ADMIN_EMAIL'] ?? '').trim().toLowerCase();
  const password = process.env['ADMIN_PASSWORD'] ?? '';

  if (!email) {
    logger.warn('ensureAdmin: ADMIN_EMAIL not set — skipping admin self-heal');
    return;
  }

  const existing = await User.findOne({ email }).select('+passwordHash');

  if (!existing) {
    if (!password) {
      logger.error(`ensureAdmin: no admin account for ${email} and ADMIN_PASSWORD unset — cannot create admin`);
      return;
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({ name: 'Admin', email, phone: '0000000000', passwordHash, role: 'admin' });
    logger.info(`ensureAdmin: created admin ${email}`);
    return;
  }

  if (existing.role !== 'admin') {
    existing.role = 'admin';
    await existing.save();
    logger.info(`ensureAdmin: promoted ${email} to admin`);
    return;
  }

  logger.info(`ensureAdmin: admin ${email} already present`);
}
