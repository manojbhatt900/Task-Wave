// assets/js/admin/login.js
// Admin login — email/password and Google Sign-in
import { emailSignIn, googleSignIn, fetchUserRecord, getRedirectPathForRecord, signOutUser, onAuthChanged } from "../core/auth-core.js";

onAuthChanged(async (user) => {
	if (!user) return;
	try {
		const record = await fetchUserRecord(user.uid);
		// If admin, send to admin dashboard; otherwise sign out
		if (record && record.data && record.data.role === "admin") {
			const path = getRedirectPathForRecord(record);
			if (location.pathname !== path) location.href = path;
		} else {
			await signOutUser();
			alert("Access denied: not an admin account");
		}
	} catch (err) {
		console.error(err);
	}
});

// Helper functions for error display
function showError(message) {
	const errorEl = document.getElementById("error-message");
	if (errorEl) {
		errorEl.textContent = message;
		errorEl.style.display = "block";
		errorEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
	} else {
		alert(message);
	}
}

function hideError() {
	const errorEl = document.getElementById("error-message");
	if (errorEl) {
		errorEl.style.display = "none";
	}
}

const form = document.querySelector("#admin-login-form");
if (form) {
	const submitBtn = form.querySelector("button[type=submit]");
	const emailInput = form.querySelector("input[name=email]");
	const passwordInput = form.querySelector("input[name=password]");
	
	// Clear error when user starts typing
	if (emailInput) {
		emailInput.addEventListener("input", hideError);
	}
	if (passwordInput) {
		passwordInput.addEventListener("input", hideError);
	}
	
	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		const email = emailInput.value.trim();
		const password = passwordInput.value;
		
		// SECURITY: Validate inputs with detailed feedback
		if (!email || !email.trim()) {
			showError("Please enter your email address");
			emailInput.focus();
			return;
		}
		
		if (!email.includes("@") || !email.includes(".")) {
			showError("Please enter a valid email address (e.g., admin@example.com)");
			emailInput.focus();
			return;
		}
		
		// SECURITY: Password is optional if using email/password, but if provided, must be valid
		if (password && password.trim()) {
			if (password.length < 6) {
				showError("Password must be at least 6 characters long");
				passwordInput.focus();
				return;
			}
		} else {
			// If no password, user might want to use Google Sign-in instead
			showError("Please enter password for email/password login, or use Google Sign-in button below");
			passwordInput.focus();
			return;
		}
		
		// Clear any previous errors
		hideError();
		
		// Disable button during login
		if (submitBtn) {
			submitBtn.disabled = true;
			submitBtn.textContent = "Signing in...";
		}
		
		try {
			const { record } = await emailSignIn(email, password);
			
			if (!record || record.data.role !== "admin") {
				await signOutUser();
				alert("Access denied: This account is not an admin account. Please contact administrator.");
				return;
			}
			
			const path = getRedirectPathForRecord(record);
			location.href = path;
		} catch (err) {
			console.error("Admin login error:", err);
			
			// SECURITY: Provide user-friendly error messages
			let errorMessage = "Sign-in failed";
			
			// Handle Firebase Auth errors
			// Handle specific Firebase Auth error codes
			if (err.code === "auth/invalid-credential") {
				errorMessage = "❌ Invalid email or password.\n\nPossible reasons:\n• Account doesn't exist in Firebase Authentication\n• Password is incorrect\n• Account not created as admin\n\nPlease:\n1. Verify email and password are correct\n2. Create account in Firebase Console if it doesn't exist\n3. See ADMIN_SETUP.md for instructions";
			} else if (err.code === "auth/user-not-found") {
				errorMessage = "❌ No account found with this email address.\n\nThis account doesn't exist in Firebase Authentication.\n\nTo create an admin account:\n1. Go to Firebase Console → Authentication → Users\n2. Click 'Add user'\n3. Enter email and password\n4. Copy the User UID\n5. Create document in Firestore: admins/{uid}\n\nSee ADMIN_SETUP.md for detailed steps.";
			} else if (err.code === "auth/wrong-password") {
				errorMessage = "❌ Incorrect password. Please check and try again.";
			} else if (err.code === "auth/invalid-email") {
				errorMessage = "❌ Invalid email address format. Please check and try again.";
			} else if (err.code === "auth/too-many-requests") {
				errorMessage = "❌ Too many failed login attempts. Please wait a few minutes and try again.";
			} else if (err.code === "auth/network-request-failed") {
				errorMessage = "❌ Network error. Please check your internet connection and try again.";
			} else if (err.code === "auth/internal-error") {
				errorMessage = "❌ Internal authentication error. Please try again in a few moments.";
			} else if (err.code === "auth/operation-not-allowed") {
				errorMessage = "❌ Email/password authentication is not enabled. Please enable it in Firebase Console → Authentication → Sign-in method.";
			} else if (err.message) {
				errorMessage = `❌ ${err.message}`;
			}
			
			// Log full error for debugging (only in console, not shown to user)
			console.error("Full error details:", {
				code: err.code,
				message: err.message,
				email: email, // Log email for debugging
				stack: err.stack
			});
			
			// Show error in UI
			showError(errorMessage);
			
			// Clear password field
			if (passwordInput) passwordInput.value = "";
			if (passwordInput) passwordInput.focus();
		} finally {
			// Re-enable button
			if (submitBtn) {
				submitBtn.disabled = false;
				submitBtn.textContent = "Sign in";
			}
		}
	});
	
	// Google Sign-in button
	const googleBtn = document.getElementById("google-signin-btn");
	if (googleBtn) {
		googleBtn.addEventListener("click", async (e) => {
			e.preventDefault();
			
			if (!googleBtn) return;
			
			// Disable button during login
			googleBtn.disabled = true;
			googleBtn.textContent = "Signing in...";
			hideError();
			
			try {
				// SECURITY: Google Sign-in for admin
				// First sign in, then verify admin role
				const { record } = await googleSignIn("admin");
				
				// SECURITY: Double-check admin role
				if (!record || record.data.role !== "admin") {
					await signOutUser();
					showError("Access denied: This Google account is not an admin account.\n\nPlease ensure:\n1. Your Google account email matches an admin document in Firestore\n2. The admin document has role: 'admin'\n\nContact administrator if you believe this is an error.");
					return;
				}
				
				const path = getRedirectPathForRecord(record);
				location.href = path;
			} catch (err) {
				console.error("Google sign-in error:", err);
				
				let errorMessage = "Google sign-in failed";
				
				if (err.code === "auth/popup-closed-by-user") {
					errorMessage = "Sign-in cancelled. Please try again.";
				} else if (err.code === "auth/popup-blocked") {
					errorMessage = "Popup blocked. Please allow popups for this site and try again.";
				} else if (err.message) {
					errorMessage = `Google sign-in error: ${err.message}`;
				}
				
				showError(errorMessage);
			} finally {
				// Re-enable button
				if (googleBtn) {
					googleBtn.disabled = false;
					googleBtn.innerHTML = `
						<svg width="18" height="18" viewBox="0 0 18 18" fill="none">
							<path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4"/>
							<path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/>
							<path d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957C.348 6.175 0 7.55 0 9s.348 2.825.957 4.039l3.007-2.332z" fill="#FBBC05"/>
							<path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
						</svg>
						Sign in with Google
					`;
				}
			}
		});
	}
}