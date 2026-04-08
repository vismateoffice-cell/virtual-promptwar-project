import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  reload,
} from 'firebase/auth';
import { doc, setDoc, getDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './config.js';

// ==============================================================
// AUTH — Real Firebase only. No demo mode.
// OTP: 6-digit code stored in Firestore with 10-min expiry.
// User must verify email before accessing the stadium.
// ==============================================================

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let _currentUser = null;

export function getCurrentUser() { return _currentUser; }

// ── Google Sign-In ─────────────────────────────────────────────
export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

// ── Email + Password login ─────────────────────────────────────
export async function signInWithEmail(email, password) {
  const result = await signInWithEmailAndPassword(auth, email, password);
  return result.user;
}

// ── Email + Password register (step 1 of OTP flow) ────────────
export async function registerWithEmail(email, password, displayName = '') {
  const result = await createUserWithEmailAndPassword(auth, email, password);
  const user   = result.user;

  // Store profile metadata immediately
  await setDoc(doc(db, 'users', user.uid), {
    uid:         user.uid,
    email:       user.email,
    displayName: displayName || user.email.split('@')[0],
    role:        'user',
    createdAt:   serverTimestamp(),
    settings:    { theme: 'dark', notifications: true }
  }, { merge: true });

  // Generate and store OTP in Firestore
  const otp = generateOTP();
  await storeOTP(user.uid, otp);

  // Send Firebase verification email (this email contains a verify link)
  // In production, replace this with a Cloud Function that sends the OTP code
  await sendEmailVerification(user, {
    url: window.location.href,
  });

  return { user, otp }; // OTP returned for dev display (remove in prod)
}

// ── Verify OTP code ────────────────────────────────────────────
export async function verifyOTP(uid, inputCode) {
  const ref  = doc(db, 'otpRequests', uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    throw { code: 'otp/not-found', message: 'OTP not found. Request a new one.' };
  }

  const { code, expiresAt } = snap.data();

  if (Date.now() > expiresAt) {
    await deleteDoc(ref);
    throw { code: 'otp/expired', message: 'OTP has expired. Request a new one.' };
  }

  if (String(code) !== String(inputCode).trim()) {
    throw { code: 'otp/invalid', message: 'Invalid code. Check your email and try again.' };
  }

  // OTP verified — delete it and mark user as verified
  await deleteDoc(ref);
  await setDoc(doc(db, 'users', uid), {
    otpVerified: true,
    verifiedAt:  serverTimestamp(),
  }, { merge: true });

  // Also reload Firebase user to get emailVerified status
  if (auth.currentUser) await reload(auth.currentUser);

  return true;
}

// ── Resend OTP ─────────────────────────────────────────────────
export async function resendOTP(user) {
  if (!user) throw new Error('No user');
  const otp = generateOTP();
  await storeOTP(user.uid, otp);
  await sendEmailVerification(user, { url: window.location.href });
  return otp; // dev only — in prod Cloud Function sends the code in the email
}

// ── Check email verified ───────────────────────────────────────
export async function checkEmailVerified() {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  return auth.currentUser.emailVerified;
}

// ── Reset password ─────────────────────────────────────────────
export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email, { url: window.location.href });
}

// ── Sign out ───────────────────────────────────────────────────
export async function signOutUser() {
  await signOut(auth);
}

// ── Auth state listener ────────────────────────────────────────
export function setupAuthListener(onLogin, onLogout) {
  onAuthStateChanged(auth, async user => {
    _currentUser = user;
    if (user) {
      // Ensure user doc exists
      try {
        await ensureUserDoc(user);
      } catch (_) {}
      onLogin(user);
    } else {
      onLogout();
    }
  });
}

// ── Helpers ────────────────────────────────────────────────────
function generateOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function storeOTP(uid, code) {
  await setDoc(doc(db, 'otpRequests', uid), {
    code,
    uid,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
    createdAt: serverTimestamp(),
  });
}

async function ensureUserDoc(user) {
  const ref  = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid:         user.uid,
      email:       user.email || '',
      displayName: user.displayName || user.email?.split('@')[0] || 'Fan',
      role:        user.email === 'vismateoffice@gmail.com' ? 'admin' : 'user',
      settings:    { theme: 'dark', notifications: true },
      createdAt:   serverTimestamp(),
    });
  }
}
