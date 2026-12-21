/**
 * Firebase Admin SDK
 * Verifies Firebase tokens and provides privileged Firebase services.
 */
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import type { App } from 'firebase-admin/app';

let adminInstance: App | null = null;

export const getFirebaseAdmin = (): App => {
  if (adminInstance) return adminInstance;

  const existingApps = getApps();
  if (existingApps.length > 0) {
    adminInstance = getApp();
    return adminInstance;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('[Firebase Admin] Missing env vars: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY');
  }

  adminInstance = initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    }),
  });

  console.log('[Firebase Admin] Initialized');
  return adminInstance;
};
