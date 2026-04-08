import {
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
  verifyOTP,
  resendOTP,
  resetPassword,
} from '../firebase/auth.js';
import { showToast } from '../utils/toast.js';

// ==============================================================
// AUTH MODAL — Multi-step:
// Step 1:  login (email+pw) or register tab
// Step 2:  OTP entry (6-digit code after registration)
// Step 3:  success / email-not-verified warning
// ==============================================================

let _pendingUser = null;
let _otpForDev   = null; // shown in console only during dev

export function initAuthModal() {
  document.getElementById('auth-modal-root').innerHTML = buildModalHTML();
  attachListeners();
}

export function openAuthModal(defaultTab = 'login') {
  const overlay = document.getElementById('auth-overlay');
  overlay.classList.add('active');
  switchTab(defaultTab);
  clearMessages();
  document.getElementById('login-email')?.focus();
}

export function closeAuthModal() {
  document.getElementById('auth-overlay').classList.remove('active');
  clearMessages();
}

// ── HTML ───────────────────────────────────────────────────────
function buildModalHTML() {
  return `
  <div class="modal-overlay" id="auth-overlay" role="dialog" aria-modal="true" aria-label="Sign in">
    <div class="auth-modal glass" id="auth-modal-box">
      <!-- CLOSE -->
      <button class="close-btn" id="auth-close-btn" aria-label="Close">✕</button>

      <!-- STEP 1: Login / Register ──────────────────────── -->
      <div id="auth-step-1">
        <p class="auth-modal-title" id="auth-title">Welcome to VPW Stadium</p>
        <p class="auth-modal-sub" id="auth-sub">Sign in to claim your free ticket</p>

        <!-- Tabs -->
        <div class="auth-tabs" role="tablist">
          <button class="auth-tab active" id="tab-login"    role="tab" aria-selected="true">Sign In</button>
          <button class="auth-tab"        id="tab-register" role="tab" aria-selected="false">Create Account</button>
        </div>

        <!-- Google -->
        <button class="btn-google" id="google-signin-btn" type="button">
          ${googleIcon()}
          Continue with Google
        </button>

        <div class="divider">or</div>

        <!-- Login Form -->
        <div id="login-form">
          <div class="form-group">
            <label class="form-label" for="login-email">Email</label>
            <input class="form-input" id="login-email" type="email" placeholder="you@example.com" autocomplete="email" />
          </div>
          <div class="form-group">
            <label class="form-label" for="login-password">Password</label>
            <input class="form-input" id="login-password" type="password" placeholder="••••••••" autocomplete="current-password" />
          </div>
          <button class="auth-footer-link-btn" id="forgot-pw-btn" type="button">Forgot password?</button>
          <button class="btn-primary" id="login-submit-btn" type="button">Sign In</button>
        </div>

        <!-- Register Form -->
        <div id="register-form" style="display:none">
          <div class="form-group">
            <label class="form-label" for="reg-email">Email</label>
            <input class="form-input" id="reg-email" type="email" placeholder="you@example.com" autocomplete="email" />
          </div>
          <div class="form-group">
            <label class="form-label" for="reg-password">Password</label>
            <input class="form-input" id="reg-password" type="password" placeholder="Min 6 characters" autocomplete="new-password" />
          </div>
          <div class="form-group">
            <label class="form-label" for="reg-confirm">Confirm Password</label>
            <input class="form-input" id="reg-confirm" type="password" placeholder="Re-enter password" autocomplete="new-password" />
          </div>
          <button class="btn-primary" id="register-submit-btn" type="button">Create Account →</button>
        </div>

        <div class="auth-error" id="auth-error-msg" role="alert"></div>
        <div class="auth-success" id="auth-success-msg" role="status"></div>
      </div>

      <!-- STEP 2: OTP Verification ──────────────────────── -->
      <div id="auth-step-2" style="display:none">
        <div style="text-align:center;margin-bottom:24px">
          <div style="font-size:2.5rem;margin-bottom:12px">📬</div>
          <h2 class="auth-modal-title">Check Your Email</h2>
          <p class="auth-modal-sub" id="otp-sent-to">We sent a 6-digit code to your email</p>
        </div>

        <label class="form-label" style="text-align:center;display:block;margin-bottom:14px">Enter Verification Code</label>
        <div class="otp-input-grid" id="otp-grid">
          ${[0,1,2,3,4,5].map(i => `
            <input class="otp-box" id="otp-${i}" type="text" inputmode="numeric"
              maxlength="1" autocomplete="one-time-code"
              aria-label="OTP digit ${i+1}" data-index="${i}" />`).join('')}
        </div>

        <div class="auth-error" id="otp-error-msg" role="alert"></div>

        <button class="btn-primary" id="otp-submit-btn" type="button" style="margin-top:18px">Verify Code</button>

        <div style="text-align:center;margin-top:16px">
          <span style="font-size:0.8rem;color:var(--text-muted)">Didn't receive it? </span>
          <button class="link-btn" id="otp-resend-btn" type="button">Resend Code</button>
        </div>

        <div style="text-align:center;margin-top:10px">
          <button class="link-btn" id="otp-back-btn" type="button" style="color:var(--text-muted)">← Go back</button>
        </div>

        <div class="auth-success" id="otp-success-msg" role="status"></div>
      </div>

    </div>
  </div>`;
}

// ── Event Listeners ────────────────────────────────────────────
function attachListeners() {
  // Close
  document.getElementById('auth-close-btn').addEventListener('click', closeAuthModal);
  document.getElementById('auth-overlay').addEventListener('click', e => {
    if (e.target.id === 'auth-overlay') closeAuthModal();
  });

  // Tabs
  document.getElementById('tab-login').addEventListener('click',    () => switchTab('login'));
  document.getElementById('tab-register').addEventListener('click', () => switchTab('register'));

  // Google
  document.getElementById('google-signin-btn').addEventListener('click', handleGoogle);

  // Login
  document.getElementById('login-submit-btn').addEventListener('click', handleLogin);
  document.getElementById('login-password').addEventListener('keydown', e => {
    if (e.key === 'Enter') handleLogin();
  });

  // Register
  document.getElementById('register-submit-btn').addEventListener('click', handleRegister);
  document.getElementById('reg-confirm').addEventListener('keydown', e => {
    if (e.key === 'Enter') handleRegister();
  });

  // Forgot pw
  document.getElementById('forgot-pw-btn').addEventListener('click', handleForgotPw);

  // OTP inputs — auto-advance + paste
  document.querySelectorAll('.otp-box').forEach(box => {
    box.addEventListener('input', e => {
      // Only allow digits
      e.target.value = e.target.value.replace(/\D/g, '');
      if (e.target.value.length === 1) {
        const next = document.getElementById(`otp-${+e.target.dataset.index + 1}`);
        next?.focus();
      }
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !e.target.value) {
        const prev = document.getElementById(`otp-${+e.target.dataset.index - 1}`);
        prev?.focus();
      }
    });
    box.addEventListener('paste', e => {
      e.preventDefault();
      const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
      [...pasted].forEach((ch, i) => {
        const box = document.getElementById(`otp-${i}`);
        if (box) box.value = ch;
      });
      document.getElementById(`otp-${Math.min(pasted.length, 5)}`)?.focus();
    });
  });

  // OTP submit
  document.getElementById('otp-submit-btn').addEventListener('click', handleOTPVerify);
  document.getElementById('otp-resend-btn').addEventListener('click', handleOTPResend);
  document.getElementById('otp-back-btn').addEventListener('click', () => {
    document.getElementById('auth-step-1').style.display = '';
    document.getElementById('auth-step-2').style.display = 'none';
    clearMessages();
    _pendingUser = null;
  });
}

// ── Handlers ───────────────────────────────────────────────────
function switchTab(tab) {
  const isLogin = tab === 'login';
  document.getElementById('tab-login').classList.toggle('active', isLogin);
  document.getElementById('tab-register').classList.toggle('active', !isLogin);
  document.getElementById('login-form').style.display    = isLogin ? '' : 'none';
  document.getElementById('register-form').style.display = isLogin ? 'none' : '';
  clearMessages();
}

async function handleGoogle() {
  setBtnLoading('google-signin-btn', true, 'Connecting…');
  try {
    const user = await signInWithGoogle();
    closeAuthModal();
    showToast(`Welcome, ${user.displayName || user.email}! 🏏`, 'success');
  } catch (err) {
    if (err.code !== 'auth/popup-closed-by-user') {
      showError(friendlyError(err.code), 'auth-error-msg');
    }
  } finally {
    setBtnLoading('google-signin-btn', false);
    document.getElementById('google-signin-btn').innerHTML = `${googleIcon()} Continue with Google`;
  }
}

async function handleLogin() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  if (!email || !password) { showError('Please fill in all fields.', 'auth-error-msg'); return; }

  setBtnLoading('login-submit-btn', true, 'Signing in…');
  try {
    const user = await signInWithEmail(email, password);
    closeAuthModal();
    showToast(`Welcome back! 🏏`, 'success');
  } catch (err) {
    showError(friendlyError(err.code), 'auth-error-msg');
  } finally {
    setBtnLoading('login-submit-btn', false, 'Sign In');
  }
}

async function handleRegister() {
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm  = document.getElementById('reg-confirm').value;
  if (!email || !password) { showError('Please fill in all fields.', 'auth-error-msg'); return; }
  if (password.length < 6)  { showError('Password must be at least 6 characters.', 'auth-error-msg'); return; }
  if (password !== confirm)  { showError('Passwords do not match.', 'auth-error-msg'); return; }

  setBtnLoading('register-submit-btn', true, 'Creating account…');
  try {
    const { user, otp } = await registerWithEmail(email, password);
    _pendingUser  = user;
    _otpForDev    = otp;

    // Show OTP step
    document.getElementById('auth-step-1').style.display = 'none';
    document.getElementById('auth-step-2').style.display = '';
    document.getElementById('otp-sent-to').textContent   = `We sent a 6-digit code to ${email}`;
    document.getElementById('otp-0')?.focus();
    clearOTPBoxes();

    // DEV ONLY: log OTP to console (in prod, Cloud Function emails it)
    console.info(`[VPW DEV] OTP code for ${email}: ${otp}`);
  } catch (err) {
    showError(friendlyError(err.code), 'auth-error-msg');
  } finally {
    setBtnLoading('register-submit-btn', false, 'Create Account →');
  }
}

async function handleOTPVerify() {
  if (!_pendingUser) return;
  const code = [...document.querySelectorAll('.otp-box')].map(b => b.value).join('');
  if (code.length < 6) { showError('Enter all 6 digits.', 'otp-error-msg'); return; }

  setBtnLoading('otp-submit-btn', true, 'Verifying…');
  try {
    await verifyOTP(_pendingUser.uid, code);
    showSuccess('Email verified! Welcome to VPW Stadium 🏏', 'otp-success-msg');
    setTimeout(() => {
      closeAuthModal();
      showToast('Account verified! Welcome 🏏', 'success');
    }, 1400);
  } catch (err) {
    showError(err.message || 'Invalid code. Try again.', 'otp-error-msg');
    // Shake animation
    document.getElementById('otp-grid').style.animation = 'shake 0.4s ease';
    setTimeout(() => {
      document.getElementById('otp-grid').style.animation = '';
    }, 400);
  } finally {
    setBtnLoading('otp-submit-btn', false, 'Verify Code');
  }
}

async function handleOTPResend() {
  if (!_pendingUser) return;
  document.getElementById('otp-resend-btn').disabled = true;
  document.getElementById('otp-resend-btn').textContent = 'Sending…';
  try {
    const otp = await resendOTP(_pendingUser);
    _otpForDev  = otp;
    console.info(`[VPW DEV] Resent OTP: ${otp}`);
    clearOTPBoxes();
    clearMessages();
    showSuccess('New code sent! Check your email.', 'otp-success-msg');
    document.getElementById('otp-0')?.focus();
  } catch (err) {
    showError('Could not resend. Wait a moment.', 'otp-error-msg');
  } finally {
    setTimeout(() => {
      document.getElementById('otp-resend-btn').disabled    = false;
      document.getElementById('otp-resend-btn').textContent = 'Resend Code';
    }, 30000); // 30s cooldown
  }
}

async function handleForgotPw() {
  const email = document.getElementById('login-email').value.trim();
  if (!email) { showError('Enter your email above first.', 'auth-error-msg'); return; }
  try {
    await resetPassword(email);
    showSuccess('Password reset email sent! Check your inbox.', 'auth-success-msg');
  } catch (err) {
    showError(friendlyError(err.code), 'auth-error-msg');
  }
}

// ── Utilities ──────────────────────────────────────────────────
function clearOTPBoxes() {
  document.querySelectorAll('.otp-box').forEach(b => b.value = '');
}

function clearMessages() {
  ['auth-error-msg','auth-success-msg','otp-error-msg','otp-success-msg'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = ''; el.className = el.className.replace(' visible',''); }
  });
}

function showError(msg, targetId = 'auth-error-msg') {
  clearMessages();
  const el = document.getElementById(targetId);
  if (el) { el.textContent = msg; el.classList.add('visible'); }
}

function showSuccess(msg, targetId = 'auth-success-msg') {
  clearMessages();
  const el = document.getElementById(targetId);
  if (el) { el.textContent = msg; el.classList.add('visible'); }
}

function setBtnLoading(id, loading, label) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.disabled = loading;
  if (loading) {
    btn._prevHTML = btn.innerHTML;
    btn.innerHTML = '<span class="spinner"></span>' + (label ? ` ${label}` : '');
  } else {
    btn.innerHTML = label ? label : (btn._prevHTML || btn.innerHTML);
  }
}

function friendlyError(code) {
  const MAP = {
    'auth/user-not-found':        'No account found. Check your email or register.',
    'auth/wrong-password':        'Incorrect password. Try again.',
    'auth/invalid-credential':    'Email or password is incorrect.',
    'auth/email-already-in-use':  'This email is already registered. Sign in instead.',
    'auth/invalid-email':         'Please enter a valid email address.',
    'auth/weak-password':         'Password must be at least 6 characters.',
    'auth/too-many-requests':     'Too many attempts. Please wait a moment.',
    'auth/network-request-failed':'Network error. Check your internet connection.',
    'auth/popup-closed-by-user':  'Sign-in window was closed.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase.',
    'auth/configuration-not-found': 'Firebase is not yet configured. See README.',
  };
  return MAP[code] || `Sign-in error. Please try again. (${code || 'unknown'})`;
}

function googleIcon() {
  return `<svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853"/>
    <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58Z" fill="#EA4335"/>
  </svg>`;
}
