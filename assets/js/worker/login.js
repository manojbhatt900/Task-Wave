// assets/js/worker/login.js
// Worker login — allow email/password and Google
import {
	emailSignIn,
	googleSignIn,
	fetchUserRecord,
	getRedirectPathForRecord,
	onAuthChanged
} from "../core/auth-core.js";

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

const form = document.querySelector("#worker-login-form");
if (form) {
	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		const email = form.querySelector("input[name=email]").value.trim();
		const password = form.querySelector("input[name=password]").value;
		try {
			const { record } = await emailSignIn(email, password);
			if (!record) {
				// No Firestore profile found -> send to user register (no worker register page)
				location.href = "/user/register.html";
				return;
			}
			const path = getRedirectPathForRecord(record);
			location.href = path;
		} catch (err) {
			showError(err.message || "Sign-in failed");
		}
	});
}

const googleBtn = document.querySelector("#google-signin");
if (googleBtn) {
	googleBtn.addEventListener("click", async () => {
		try {
			const { record } = await googleSignIn("worker");
			const path = getRedirectPathForRecord(record);
			location.href = path;
		} catch (err) {
			showError(err.message || "Google sign-in failed");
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