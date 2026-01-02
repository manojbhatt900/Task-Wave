// assets/js/core/guard.js
// Client-side auth guard and role-based protection
// Designed to be small, safe, and to call-only redirect (no UI assumptions)

import { onAuthChanged, fetchUserRecord, getRedirectPathForRecord } from "./auth-core.js";

function _redirect(path) {
	if (!path) return;
	// Only navigate if different
	try {
		if (location.pathname !== path) location.href = path;
	} catch (e) {
		console.error("Redirect failed", e);
	}
}

/**
 * protectPage - enforce that the current page may only be accessed by users
 * with one of the allowedRoles. If allowedRoles is null/undefined, only
 * enforces authentication (any signed-in user). The function will redirect
 * unauthenticated users to the appropriate login page based on role intent
 * and will redirect users with mismatched roles to their proper dashboard.
 *
 * Usage in HTML pages (module script):
 * import { protectPage } from './assets/js/core/guard.js';
 * protectPage(['admin']);
 */
function protectPage(allowedRoles) {
	// allowedRoles: array of strings e.g. ['admin'] or ['user','worker']
	onAuthChanged(async (user) => {
		if (!user) {
			// not signed in — send to a generic login page depending on allowedRoles
			// prefer role-specific login when a single role is required
			if (Array.isArray(allowedRoles) && allowedRoles.length === 1) {
				const role = allowedRoles[0];
				if (role === "admin") return _redirect('/admin/login.html');
				if (role === "worker") return _redirect('/worker/login.html');
				return _redirect('/user/login.html');
			}
			return _redirect('/index.html');
		}

		try {
			const record = await fetchUserRecord(user.uid);
			if (!record || !record.data || !record.data.role) {
				// no profile — send to user login or registration flow
				return _redirect('/user/login.html');
			}

			// If page allows any authenticated user, ensure correct landing
			if (!allowedRoles || allowedRoles.length === 0) {
				const path = getRedirectPathForRecord(record);
				return _redirect(path);
			}

			// Check if user's role is allowed
			const userRole = record.data.role;
			if (allowedRoles.includes(userRole)) {
				// allowed: but for workers, ensure profileCompleted check is respected
				if (userRole === 'worker' && !record.data.profileCompleted) {
					return _redirect('/worker/profile.html');
				}
				// permitted to view page — do nothing
				return;
			}

			// Not allowed — redirect to their correct dashboard
			const path = getRedirectPathForRecord(record);
			return _redirect(path);
		} catch (err) {
			console.error('Guard error', err);
			// on error, sign out or send to login to be safe
			return _redirect('/user/login.html');
		}
	});
}

/**
 * requireAdmin - convenience wrapper that protects a page for admins only
 */
function requireAdmin() {
	protectPage(['admin']);
}

export { protectPage, requireAdmin };
