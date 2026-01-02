// assets/js/worker/register.js
import { emailRegister, googleSignIn, getRedirectPathForRecord } from "../core/auth-core.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const form = document.getElementById('worker-register-form');
const msg = document.getElementById('reg-msg');
const googleBtn = document.getElementById('google-register');
const submitBtn = form ? form.querySelector('button[type=submit]') : null;

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    hideSuccess();
    
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;
    
    if (!name) {
      showError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      showError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      showError('Passwords do not match.');
      return;
    }
    
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating Account...";
    }
    
    try {
      const { credential, record } = await emailRegister(email, password, 'worker', { displayName: name, email });
      // registration successful — redirect based on record
      const path = getRedirectPathForRecord(record);
      location.href = path || '/worker/dashboard.html';
    } catch (err) {
      console.error('Register failed', err);
      showError(err.message || 'Registration failed');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Create Worker Account";
      }
    }
  });
}

// Google signup flow: ask for a name before invoking Google
if (googleBtn) {
  googleBtn.addEventListener('click', async () => {
    hideError();
    // prompt user for their full name before Google sign-in
    const name = window.prompt('Please enter your full name (this will be saved to your profile)');
    if (name === null) return; // user cancelled
    const trimmed = (name || '').trim();
    if (!trimmed) {
      showError('Name is required to continue with Google sign-up.');
      return;
    }
    try {
      const { credential, record } = await googleSignIn('worker');
      // If Google profile didn't provide a displayName, update worker doc with provided name.
      try {
        const uid = credential.user.uid;
        const { doc, updateDoc } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
        const { db } = await import('../core/firebase.js');
        const ref = doc(db, 'workers', uid);
        await updateDoc(ref, { displayName: trimmed, email: credential.user.email || record.data.email || null, createdAt: record.data.createdAt || null });
      } catch (e) {
        // ignore update failure; sign-in still succeeded
        console.warn('Failed to set displayName after Google sign-in', e);
      }
      // redirect
      const path = getRedirectPathForRecord(record);
      location.href = path || '/worker/dashboard.html';
    } catch (err) {
      console.error('Google register failed', err);
      showError(err.message || 'Google sign-up failed');
    }
  });
}

function showError(message) {
	if (msg) {
		msg.style.color = '#c0392b';
		msg.textContent = message;
		msg.style.display = 'block';
	} else {
		alert(message);
	}
}

function hideError() {
	if (msg) {
		msg.style.display = 'none';
		msg.textContent = '';
	}
}

function showSuccess(message) {
	const successEl = document.getElementById('success-message');
	if (successEl) {
		successEl.textContent = message;
		successEl.style.display = 'block';
	}
}

function hideSuccess() {
	const successEl = document.getElementById('success-message');
	if (successEl) {
		successEl.style.display = 'none';
	}
}
