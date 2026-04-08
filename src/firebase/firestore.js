import {
  doc, getDoc, setDoc, addDoc, getDocs, deleteDoc,
  collection, query, where, orderBy, serverTimestamp, runTransaction,
  limit,
} from 'firebase/firestore';
import { httpsCallable }   from 'firebase/functions';
import { db, functions }   from './config.js';

// ==============================================================
// FIRESTORE — All database operations
// Ticket writes go through Cloud Function (no direct client write)
// ==============================================================

const ADMIN_EMAIL = 'vismateoffice@gmail.com';

/* ─── Users ─── */
export async function createUserDoc(user, additionalInfo = {}) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid:         user.uid,
      email:       user.email,
      displayName: additionalInfo.displayName || user.displayName || '',
      role:        user.email === ADMIN_EMAIL ? 'admin' : 'user',
      settings: {
        theme: 'dark',
        notifications: true,
        ...additionalInfo.settings
      },
      createdAt: serverTimestamp(),
    });
  }
}

export async function updateUserProfile(uid, data) {
  const ref = doc(db, 'users', uid);
  await setDoc(ref, { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

export async function getUserRole(uid) {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data().role || 'user') : 'user';
  } catch { return 'user'; }
}

/* ─── Matches ─── */
export async function listMatches() {
  try {
    const snap = await getDocs(collection(db, 'matches'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

export async function getActiveMatch() {
  try {
    const q = query(collection(db, 'matches'), where('status', '==', 'active'), limit(1));
    const snap = await getDocs(q);
    return snap.docs.length ? { id: snap.docs[0].id, ...snap.docs[0].data() } : null;
  } catch { return null; }
}

/* ─── Ticket Flow — via Cloud Function ─── */
export async function createTicketFlow(ticketData) {
  const activeMatch = await getActiveMatch();

  // If Firebase not connected yet, run in demo mode
  if (!isFirebaseConnected()) {
    return demoTicket(ticketData, activeMatch);
  }

  try {
    const createTicket = httpsCallable(functions, 'createTicket');
    const result = await createTicket({
      ...ticketData,
      matchId:   activeMatch?.id  || 'demo-match',
      matchDate: activeMatch?.date || new Date().toISOString(),
      teams:     activeMatch?.teams || 'India vs Pakistan',
      venue:     activeMatch?.venue || 'VPW Stadium',
    });
    return result.data.ticket;
  } catch (err) {
    // Fallback to demo if functions not deployed
    console.warn('Cloud Function not available, using demo mode:', err.message);
    return demoTicket(ticketData, activeMatch);
  }
}

function demoTicket(ticketData, match) {
  return {
    ticketId:     'VPW-' + Date.now(),
    ...ticketData,
    teams:        match?.teams || 'India vs Pakistan',
    venue:        match?.venue || 'VPW Stadium',
    matchDate:    match?.date  || '2026-04-15',
    status:       'confirmed',
    createdAt:    new Date().toISOString(),
  };
}

function isFirebaseConnected() {
  const config = db.app.options;
  return config.projectId && config.projectId !== 'YOUR_PROJECT_ID';
}

/* ─── User's own tickets ─── */
export async function getUserTickets(uid) {
  try {
    const q = query(
      collection(db, 'tickets'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

/* ─── Admin: All users ─── */
export async function listAllUsers() {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

/* ─── Admin: All tickets ─── */
export async function listAllTickets() {
  try {
    const q = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

/* ─── Admin: Add/remove matches ─── */
export async function adminAddMatch(matchData) {
  // Prefer Cloud Function, fallback to direct write for dev
  if (isFirebaseConnected()) {
    try {
      const fn = httpsCallable(functions, 'adminAddMatch');
      const res = await fn(matchData);
      return res.data;
    } catch (_) {}
  }
  await addDoc(collection(db, 'matches'), { ...matchData, createdAt: serverTimestamp() });
}

export async function adminRemoveMatch(matchId) {
  if (isFirebaseConnected()) {
    try {
      const fn = httpsCallable(functions, 'adminRemoveMatch');
      await fn({ matchId });
      return;
    } catch (_) {}
  }
  await deleteDoc(doc(db, 'matches', matchId));
}
