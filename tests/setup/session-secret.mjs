// Offline tests load the Keystone config, which requires SESSION_SECRET (no built-in fallback).
// Give each test run a throwaway random secret unless one is already set.
import crypto from 'node:crypto';
if (!process.env.SESSION_SECRET) process.env.SESSION_SECRET = crypto.randomBytes(32).toString('hex');
