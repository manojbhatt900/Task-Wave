// assets/js/core/auth-core.js
// Common authentication helpers (email/password + Google)
// Uses `auth` and `db` exported from `assets/js/core/firebase.js`

import {
	signInWithEmailAndPassword,
	createUserWithEmailAndPassword,
	signInWithPopup,
	GoogleAuthProvider,
	signOut as firebaseSignOut,
	onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import {
	doc,
	getDoc,
	setDoc,
	serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";

// --- helpers ---
const COLLECTIONS = {
	user: "users",
	worker: "workers",
	admin: "admins"
};

async function fetchUserRecord(uid) {
	if (!uid) return null;

	// check admins -> workers -> users (admins are rare)
	const collections = ["admins", "workers", "users"];
	for (const col of collections) {
		const ref = doc(db, col, uid);
		const snap = await getDoc(ref);
		if (snap.exists()) {
			return { collection: col, id: snap.id, data: snap.data() };
		}
	}
	return null;
}

function _collectionForRole(role) {
	return COLLECTIONS[role] || COLLECTIONS.user;
}

function getRedirectPathForRecord(record) {
	if (!record || !record.data || !record.data.role) return "/index.html";
	const role = record.data.role;
	if (role === "admin") return "/admin/dashboard.html";
	if (role === "user") return "/user/dashboard.html";
	if (role === "worker") {
		if (!record.data.profileCompleted) return "/worker/profile.html";
		return "/worker/dashboard.html";
	}
	return "/index.html";
}

// --- exported actions ---
async function emailSignIn(email, password) {
	const cred = await signInWithEmailAndPassword(auth, email, password);
	const uid = cred.user.uid;
	const record = await fetchUserRecord(uid);
	return { credential: cred, record };
}

async function emailRegister(email, password, role = "user", extra = {}) {
	// role should be one of: user | worker | admin
	if (!["user", "worker", "admin"].includes(role)) {
		throw new Error("Invalid role");
	}

	const cred = await createUserWithEmailAndPassword(auth, email, password);
	const uid = cred.user.uid;
	const collection = _collectionForRole(role);
	const ref = doc(db, collection, uid);
	const base = {
		role,
		createdAt: serverTimestamp(),
		...extra
	};

	if (role === "worker") {
		base.approved = false;
		base.profileCompleted = false;
	}

	await setDoc(ref, base);
	const record = { collection, id: uid, data: base };
	return { credential: cred, record };
}

async function googleSignIn(preferredRole = "user") {
	// SECURITY: Allow Google sign-in for admin, but we'll verify admin role in Firestore
	const provider = new GoogleAuthProvider();
	const cred = await signInWithPopup(auth, provider);
	const uid = cred.user.uid;

	// SECURITY: Check if user document already exists (in any collection)
	const existing = await fetchUserRecord(uid);
	if (existing) return { credential: cred, record: existing };

	// SECURITY: Only auto-create non-admin accounts
	// Admin accounts must be manually created in Firestore
	if (preferredRole === "admin") {
		// Don't auto-create admin - must exist in Firestore
		const adminRecord = await fetchUserRecord(uid);
		if (!adminRecord || adminRecord.data.role !== "admin") {
			throw new Error("Admin account not found. Please ensure admin document exists in Firestore admins collection.");
		}
		return { credential: cred, record: adminRecord };
	}

	const collection = _collectionForRole(preferredRole);
	const ref = doc(db, collection, uid);
	const docData = {
		role: preferredRole,
		displayName: cred.user.displayName || null,
		email: cred.user.email || null,
		createdAt: serverTimestamp()
	};
	if (preferredRole === "worker") {
		docData.approved = false;
		docData.profileCompleted = false;
	}
	await setDoc(ref, docData);
	
	// SECURITY: Return record with role explicitly set (since serverTimestamp might not be resolved immediately)
	// The record data structure must include role for getRedirectPathForRecord to work correctly
	const recordData = {
		role: preferredRole, // Explicitly set role (required for redirect)
		displayName: cred.user.displayName || null,
		email: cred.user.email || null,
		createdAt: serverTimestamp() // Keep serverTimestamp for actual storage
	};
	if (preferredRole === "worker") {
		recordData.approved = false;
		recordData.profileCompleted = false;
	}
	
	return { credential: cred, record: { collection, id: uid, data: recordData } };
}

async function signOutUser() {
	return firebaseSignOut(auth);
}

function onAuthChanged(cb) {
	return onAuthStateChanged(auth, cb);
}

export {
	emailSignIn,
	emailRegister,
	googleSignIn,
	signOutUser,
	fetchUserRecord,
	getRedirectPathForRecord,
	onAuthChanged
};

// minimal export default is intentionally omitted to keep named exports explicit