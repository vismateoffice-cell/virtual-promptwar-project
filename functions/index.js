const functions = require('firebase-functions');
const admin     = require('firebase-admin');
const nodemailer = require('nodemailer');

admin.initializeApp();
const db = admin.firestore();

// ==============================================================
// EMAIL TRANSPORT — Configure with your Gmail credentials
// Set via: firebase functions:config:set email.user="..." email.pass="..."
// ==============================================================
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: functions.config().email?.user || process.env.EMAIL_USER || '',
    pass: functions.config().email?.pass || process.env.EMAIL_PASS || '',
  },
});

const ADMIN_EMAIL  = 'vismateoffice@gmail.com';
const RATE_LIMIT   = 5; // max requests per minute
const RATE_WINDOW  = 60 * 1000; // 1 minute in ms

// ==============================================================
// onUserCreated — Admin role assignment (single source of truth)
// No frontend trust. Role assigned server-side only.
// ==============================================================
exports.onUserCreated = functions.auth.user().onCreate(async (user) => {
  const role = user.email === ADMIN_EMAIL ? 'admin' : 'user';
  
  // Create the user document first
  await db.collection('users').doc(user.uid).set({
    uid:         user.uid,
    email:       user.email || '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Fan',
    role,
    settings:    { theme: 'dark', notifications: true },
    createdAt:   admin.firestore.FieldValue.serverTimestamp(),
  });

  console.log(`User created: ${user.email}, role: ${role}`);

  // Send Welcome Email
  try {
    await sendWelcomeEmail(user.email, {
      displayName: user.displayName || user.email?.split('@')[0] || 'Fan'
    });
  } catch (err) {
    console.error('Welcome email failed:', err);
  }
});

// ==============================================================
// createTicket (callable) — Ticket creation with:
// - Seat format validation
// - Seat lock (10min TTL)
// - Rate limiting (5/min per user)
// - Firestore atomic transaction
// - Email confirmation
// ==============================================================
exports.createTicket = functions.https.onCall(async (data, context) => {
  // Auth guard
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be signed in.');
  }

  const uid   = context.auth.uid;
  const email = context.auth.token.email || '';

  // Rate limiting — 5 requests per minute per user
  await checkRateLimit(uid);

  // Validate seat format: e.g. SECTION-A1 or NORTH-LOWER-A3
  const { sectionId, seatCode, sectionLabel, tier, matchId, matchDate, teams, venue, userEmail } = data;

  if (!seatCode || !/^[A-Z0-9_-]+-[A-Z][0-9]{1,2}$/.test(seatCode)) {
    throw new functions.https.HttpsError('invalid-argument', 'Invalid seat format.');
  }
  if (!sectionId) {
    throw new functions.https.HttpsError('invalid-argument', 'Section ID is required.');
  }

  const seatLockRef  = db.collection('seatLocks').doc(`${matchId}_${seatCode}`);
  const ticketRef    = db.collection('tickets').doc();

  // Atomic transaction: check lock + write lock + write ticket
  await db.runTransaction(async (tx) => {
    const lockSnap = await tx.get(seatLockRef);

    if (lockSnap.exists()) {
      const lock = lockSnap.data();
      const now  = Date.now();
      if (lock.expiresAt > now && lock.userId !== uid) {
        throw new functions.https.HttpsError('already-exists', 'This seat is currently locked by another user.');
      }
    }

    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
    tx.set(seatLockRef, { seatId: seatCode, userId: uid, expiresAt });

    tx.set(ticketRef, {
      ticketId:     ticketRef.id,
      userId:       uid,
      userEmail:    userEmail || email,
      matchId:      matchId || 'unknown',
      matchDate:    matchDate || '',
      teams:        teams || '',
      venue:        venue || 'VPW Stadium',
      sectionId,
      sectionLabel: sectionLabel || sectionId,
      tier:         tier || 'general',
      seatCode,
      status:       'confirmed',
      qrCodeUrl:    '',
      createdAt:    admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  const ticketData = {
    ticketId:     ticketRef.id,
    seatCode,
    sectionId,
    sectionLabel: sectionLabel || sectionId,
    tier,
    matchDate,
    teams:        teams || 'India vs Pakistan',
    venue:        venue || 'VPW Stadium',
    status:       'confirmed',
  };

  // Send confirmation email (non-blocking)
  sendConfirmationEmail(userEmail || email, ticketData).catch(err =>
    console.error('Email send failed:', err)
  );

  return { success: true, ticket: ticketData };
});

// ==============================================================
// sendReminderEmail (scheduled) — Every 60 minutes
// Targets tickets with status = 'selected' (NOT confirmed)
// These are seats picked but "Get Free Pass" never clicked
// ==============================================================
exports.sendReminders = functions.pubsub.schedule('every 60 minutes').onRun(async () => {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000); // 30 min ago

  const q = await db.collection('tickets')
    .where('status', '==', 'selected')
    .where('createdAt', '<=', cutoff)
    .get();

  const sends = q.docs.map(async (snap) => {
    const ticket = snap.data();
    if (!ticket.userEmail) return;
    await sendReminderEmail(ticket.userEmail, ticket);
    // Optionally mark as "reminded"
    await snap.ref.update({ reminded: true });
  });

  await Promise.allSettled(sends);
  console.log(`Sent ${sends.length} reminder emails`);
});

// ==============================================================
// adminAddMatch (callable) — Admin-only
// ==============================================================
exports.adminAddMatch = functions.https.onCall(async (data, context) => {
  await assertAdmin(context);
  const ref = await db.collection('matches').add({
    ...data,
    status:    'active',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { matchId: ref.id };
});

// ==============================================================
// adminRemoveMatch (callable) — Admin-only
// ==============================================================
exports.adminRemoveMatch = functions.https.onCall(async (data, context) => {
  await assertAdmin(context);
  const { matchId } = data;
  if (!matchId) throw new functions.https.HttpsError('invalid-argument', 'matchId required.');
  await db.collection('matches').doc(matchId).delete();
  return { success: true };
});

// ── Helpers ───────────────────────────────────────────────────

async function assertAdmin(context) {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be signed in.');
  }
  const userDoc = await db.collection('users').doc(context.auth.uid).get();
  if (!userDoc.exists() || userDoc.data().role !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Admin access required.');
  }
}

async function checkRateLimit(uid) {
  const limitRef  = db.collection('rateLimits').doc(uid);
  const now       = Date.now();
  const windowStart = now - RATE_WINDOW;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(limitRef);
    const data = snap.exists() ? snap.data() : { requests: [], uid };
    const recent = (data.requests || []).filter(t => t > windowStart);

    if (recent.length >= RATE_LIMIT) {
      throw new functions.https.HttpsError('resource-exhausted', 'Rate limit exceeded. Max 5 requests per minute.');
    }

    recent.push(now);
    tx.set(limitRef, { uid, requests: recent });
  });
}

async function sendWelcomeEmail(toEmail, { displayName }) {
  if (!toEmail) return;
  const html = buildWelcomeHTML(displayName);
  await transporter.sendMail({
    from:    `"VPW Stadium" <${functions.config().email?.user || ''}>`,
    to:      toEmail,
    subject: `Welcome to the Stadium, ${displayName}! 🏏`,
    html,
  });
}

async function sendConfirmationEmail(toEmail, ticket) {
  if (!toEmail) return;
  const html = buildConfirmationHTML(ticket);
  await transporter.sendMail({
    from:    `"VPW Stadium" <${functions.config().email?.user || ''}>`,
    to:      toEmail,
    subject: 'Your Stadium Pass is Confirmed ✓',
    html,
  });
}

async function sendReminderEmail(toEmail, ticket) {
  if (!toEmail) return;
  const html = buildReminderHTML(ticket);
  await transporter.sendMail({
    from:    `"VPW Stadium" <${functions.config().email?.user || ''}>`,
    to:      toEmail,
    subject: 'One Step Away From the Match Experience',
    html,
  });
}

function buildConfirmationHTML(ticket) {
  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
</head>
<body style="background:#0B0F14;font-family:'Helvetica Neue',Arial,sans-serif;margin:0;padding:40px 20px">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr>
      <td style="background:#11161C;border:1px solid rgba(255,255,255,0.06);border-radius:16px;padding:40px">
        <p style="color:#3B82F6;font-size:13px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;margin:0 0 20px">Virtual Prompt War Cricket</p>
        <h1 style="color:#E5E7EB;font-size:28px;font-weight:800;margin:0 0 10px;letter-spacing:-0.03em">Your stadium pass<br/>is confirmed.</h1>
        <p style="color:#9CA3AF;font-size:15px;margin:0 0 32px">Your seat is reserved. Show this at the entrance.</p>

        <table width="100%" cellpadding="0" cellspacing="0" style="background:#1A222B;border-radius:12px;padding:24px;margin-bottom:28px">
          <tr>
            <td style="padding-bottom:16px">
              <p style="color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 4px">Match</p>
              <p style="color:#E5E7EB;font-size:17px;font-weight:700;margin:0">${ticket.teams || 'India vs Pakistan'}</p>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:16px">
              <p style="color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 4px">Venue</p>
              <p style="color:#E5E7EB;font-size:15px;font-weight:600;margin:0">${ticket.venue || 'VPW Stadium'}</p>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:16px">
              <p style="color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 4px">Section</p>
              <p style="color:#E5E7EB;font-size:15px;font-weight:600;margin:0">${ticket.sectionLabel || ticket.sectionId}</p>
            </td>
          </tr>
          <tr>
            <td>
              <p style="color:#6B7280;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 4px">Seat</p>
              <p style="color:#3B82F6;font-size:22px;font-weight:800;margin:0;letter-spacing:0.05em">${ticket.seatCode}</p>
            </td>
          </tr>
        </table>

        <p style="color:#6B7280;font-size:13px;margin:0 0 4px">Ticket ID</p>
        <p style="color:#4B5563;font-size:12px;font-family:monospace;margin:0 0 32px">${ticket.ticketId}</p>

        <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:0 0 28px"/>
        <p style="color:#6B7280;font-size:13px;line-height:1.6;margin:0">This pass is free and non-transferable.<br/>Bring this email or your QR code to enter.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 0;text-align:center">
        <p style="color:#374151;font-size:12px;margin:0">VPW Stadium · Virtual Prompt War Cricket</p>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

function buildWelcomeHTML(displayName) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="background:#0B0F14;font-family:'Helvetica Neue',Arial,sans-serif;margin:0;padding:40px 20px">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr>
      <td style="background:#11161C;border:1px solid rgba(59,130,246,0.2);border-radius:20px;padding:50px 40px;text-align:center">
        <div style="font-size:3rem;margin-bottom:20px">🏏</div>
        <p style="color:#3B82F6;font-size:14px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;margin:0 0 16px">Welcome to VPW Stadium</p>
        <h1 style="color:#E5E7EB;font-size:32px;font-weight:900;margin:0 0 16px;letter-spacing:-0.03em">Welcome to the Club, ${displayName}!</h1>
        <p style="color:#9CA3AF;font-size:16px;line-height:1.6;margin:0 0 32px">We're thrilled to have you at the VPW Stadium. Your account is ready, and your cricket journey begins now.</p>
        
        <div style="background:rgba(255,255,255,0.03);border-radius:12px;padding:24px;margin-bottom:32px;text-align:left">
          <p style="color:#E5E7EB;font-size:15px;font-weight:700;margin:0 0 12px">What's Next?</p>
          <ul style="color:#9CA3AF;font-size:14px;line-height:1.8;padding-left:18px;margin:0">
            <li>Explore upcoming matches</li>
            <li>Pick your favorite seat in our premium tiers</li>
            <li>Interact with VPW Scout, your AI match assistant</li>
          </ul>
        </div>

        <a href="https://yourapp.web.app" style="display:inline-block;padding:16px 40px;background:#3B82F6;color:#fff;font-weight:800;font-size:16px;text-decoration:none;border-radius:12px;box-shadow:0 10px 20px rgba(59,130,246,0.3)">Go to Stadium →</a>
        
        <p style="color:#4B5563;font-size:12px;margin-top:40px">© 2026 VPW Stadium · ICC World Cup Official Venue Partner</p>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

function buildReminderHTML(ticket) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="background:#0B0F14;font-family:'Helvetica Neue',Arial,sans-serif;margin:0;padding:40px 20px">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr>
      <td style="background:#11161C;border:1px solid rgba(245,158,11,0.2);border-radius:16px;padding:40px">
        <p style="color:#F59E0B;font-size:13px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;margin:0 0 20px">Your seat is waiting</p>
        <h1 style="color:#E5E7EB;font-size:26px;font-weight:800;margin:0 0 12px;letter-spacing:-0.02em">You are one step away<br/>from the match experience.</h1>
        <p style="color:#9CA3AF;font-size:15px;line-height:1.6;margin:0 0 32px">Seat <strong style="color:#E5E7EB">${ticket.seatCode}</strong> in ${ticket.sectionLabel || ticket.sectionId} is still available for you. Return to the stadium and claim your free pass before it expires.</p>

        <a href="https://yourapp.web.app" style="display:inline-block;padding:14px 32px;background:#3B82F6;color:#fff;font-weight:700;font-size:15px;text-decoration:none;border-radius:10px">Return to Stadium →</a>

        <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:32px 0"/>
        <p style="color:#6B7280;font-size:12px;margin:0">If you no longer want this seat, simply ignore this email.</p>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}
