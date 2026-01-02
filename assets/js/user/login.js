// assets/js/user/login.js
// Login page script for Users
import {
	emailSignIn,
	googleSignIn,
	fetchUserRecord,
	getRedirectPathForRecord,
	onAuthChanged
} from "../core/auth-core.js";

// If a user is already signed in, redirect based on role
onAuthChanged(async (user) => {
	if (!user) return;
	try {
		const record = await fetchUserRecord(user.uid);
		const path = getRedirectPathForRecord(record);
		if (path && location.pathname !== path) location.href = path;
	} catch (err) {
		console.error(err);
	}
});

const form = document.querySelector("#login-form");
if (form) {
	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		const email = form.querySelector("input[name=email]").value.trim();
		const password = form.querySelector("input[name=password]").value;
		try {
			const { record } = await emailSignIn(email, password);
			if (!record) {
				// No Firestore profile found -> send user to register
				location.href = "/user/register.html";
				return;
			}
			
			// SECURITY: Verify record has valid role
			if (!record.data || !record.data.role) {
				showError("Invalid user account. Please contact support.");
				return;
			}
			
			const path = getRedirectPathForRecord(record);
			console.log("Login successful, redirecting to:", path);
			
			// SECURITY: Ensure valid redirect path
			if (!path || path === "/login.html" || path.includes("/login.html")) {
				console.warn("Invalid redirect path, using default");
				location.href = "/user/dashboard.html";
				return;
			}
			
			location.href = path;
		} catch (err) {
			console.error("Login error:", err);
			let errorMessage = err.message || "Sign-in failed";
			
			// SECURITY: Better error messages
			if (errorMessage.includes("user-not-found")) {
				errorMessage = "No account found with this email. Please register first.";
			} else if (errorMessage.includes("wrong-password")) {
				errorMessage = "Incorrect password. Please try again.";
			} else if (errorMessage.includes("invalid-email")) {
				errorMessage = "Please enter a valid email address.";
			} else if (errorMessage.includes("too-many-requests")) {
				errorMessage = "Too many failed attempts. Please try again later.";
			}
			
			showError(errorMessage);
		}
	});
}

const googleBtn = document.querySelector("#google-signin");
if (googleBtn) {
	googleBtn.addEventListener("click", async () => {
		try {
			hideError();
			googleBtn.disabled = true;
			if (googleBtn.textContent) googleBtn.textContent = "Connecting...";
			
			const { record } = await googleSignIn("user");
			
			if (!record || !record.data || !record.data.role) {
				showError("Invalid user account. Please contact support.");
				googleBtn.disabled = false;
				return;
			}
			
			const path = getRedirectPathForRecord(record);
			console.log("Google login successful, redirecting to:", path);
			
			// SECURITY: Ensure valid redirect path
			if (!path || path === "/login.html" || path.includes("/login.html")) {
				console.warn("Invalid redirect path, using default");
				location.href = "/user/dashboard.html";
				return;
			}
			
			location.href = path;
		} catch (err) {
			console.error("Google sign-in error:", err);
			let errorMessage = err.message || "Google sign-in failed";
			
			// SECURITY: Better error messages
			if (errorMessage.includes("popup-closed-by-user")) {
				errorMessage = "Google sign-in was cancelled. Please try again.";
			} else if (errorMessage.includes("popup-blocked")) {
				errorMessage = "Popup was blocked. Please allow popups for this site.";
			}
			
			showError(errorMessage);
			googleBtn.disabled = false;
			if (googleBtn.textContent) googleBtn.textContent = "Sign in with Google";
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