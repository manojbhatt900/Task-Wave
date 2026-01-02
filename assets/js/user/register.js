// assets/js/user/register.js
import { emailRegister, googleSignIn, getRedirectPathForRecord } from "../core/auth-core.js";

const form = document.querySelector("#register-form");
if (form) {
	const submitBtn = form.querySelector("button[type=submit]");
	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		const email = form.querySelector("input[name=email]").value.trim();
		const password = form.querySelector("input[name=password]").value;
		
		if (submitBtn) {
			submitBtn.disabled = true;
			submitBtn.textContent = "Creating...";
		}
		hideError();
		
		try {
			const { record } = await emailRegister(email, password, "user");
			console.log("Email registration successful, record:", record);
			
			// Get redirect path
			const path = getRedirectPathForRecord(record);
			console.log("Redirect path:", path);
			
			// SECURITY: Ensure we're not redirecting to non-existent login.html
			if (path === "/login.html" || path.includes("/login.html")) {
				console.warn("Invalid redirect path detected, using default");
				location.href = "/user/dashboard.html";
				return;
			}
			
			location.href = path || "/user/dashboard.html";
		} catch (err) {
			console.error("Registration error:", err);
			let errorMessage = err.message || "Registration failed";
			
			// SECURITY: Better error messages for common issues
			if (errorMessage.includes("network-request-failed") || errorMessage.includes("CONNECTION_REFUSED")) {
				errorMessage = "❌ Cannot connect to Firebase emulator. Please make sure you have started all emulators:\n\nRun: firebase emulators:start\n\nThen refresh this page and try again.";
			} else if (errorMessage.includes("email-already-in-use")) {
				errorMessage = "This email is already registered. Please sign in instead.\n\nRedirecting to login page...";
				// Show redirect notice
				const redirectNotice = document.getElementById("redirect-notice");
				if (redirectNotice) {
					redirectNotice.style.display = "block";
				}
				// Auto-redirect to login page after 3 seconds
				setTimeout(() => {
					location.href = "/user/login.html";
				}, 3000);
			} else if (errorMessage.includes("weak-password")) {
				errorMessage = "Password is too weak. Please use at least 6 characters.";
			} else if (errorMessage.includes("invalid-email")) {
				errorMessage = "Please enter a valid email address.";
			}
			
			showError(errorMessage);
			if (submitBtn) {
				submitBtn.disabled = false;
				submitBtn.textContent = "Create Account";
			}
		}
	});
}

const googleBtn = document.querySelector("#google-signin");
if (googleBtn) {
	googleBtn.addEventListener("click", async () => {
		try {
			hideError();
			googleBtn.disabled = true;
			googleBtn.textContent = "Connecting...";
			
			const { record } = await googleSignIn("user");
			console.log("Google sign-in successful, record:", record);
			
			// SECURITY: Verify record exists and has role
			if (!record || !record.data) {
				console.error("No record found after Google sign-in");
				location.href = "/user/login.html";
				return;
			}
			
			// Get redirect path - should always be /user/dashboard.html for new users
			const path = getRedirectPathForRecord(record);
			console.log("Redirect path:", path);
			
			// SECURITY: Ensure we're not redirecting to non-existent login.html
			if (path === "/login.html" || path.includes("/login.html")) {
				console.warn("Invalid redirect path detected, using default");
				location.href = "/user/dashboard.html";
				return;
			}
			
			location.href = path || "/user/dashboard.html";
		} catch (err) {
			console.error("Google sign-in error:", err);
			let errorMessage = err.message || "Google sign-up failed";
			
			// SECURITY: Better error messages
			if (errorMessage.includes("network-request-failed") || errorMessage.includes("CONNECTION_REFUSED")) {
				errorMessage = "❌ Cannot connect to Firebase emulator. Please make sure you have started all emulators:\n\nRun: firebase emulators:start\n\nThen refresh this page and try again.";
			} else if (errorMessage.includes("popup-closed-by-user")) {
				errorMessage = "Google sign-in was cancelled. Please try again.";
			} else if (errorMessage.includes("popup-blocked")) {
				errorMessage = "Popup was blocked. Please allow popups for this site and try again.";
			}
			
			showError(errorMessage);
			googleBtn.disabled = false;
			googleBtn.innerHTML = googleBtn.innerHTML || "Sign up with Google";
		}
	});
}

function showError(message) {
	const errorEl = document.getElementById("error-message");
	if (errorEl) {
		errorEl.textContent = message;
		errorEl.style.display = "block";
	} else {
		alert(message);
	}
}

function hideError() {
	const errorEl = document.getElementById("error-message");
	if (errorEl) errorEl.style.display = "none";
}