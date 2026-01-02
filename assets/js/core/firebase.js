// assets/js/core/firebase.js

// 🔹 Firebase core imports
import { initializeApp, getApps, getApp } 
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

// 🔹 Auth imports
import { getAuth, connectAuthEmulator } 
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// 🔹 Firestore imports
import { getFirestore, connectFirestoreEmulator } 
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";


// 🔐 Firebase Config (SINGLE SOURCE OF TRUTH)
const firebaseConfig = {
  apiKey: "AIzaSyCcFMGRHOLJuDlSzpbrNbnqefc5oHR0nFw",
  authDomain: "taskwave-9292.firebaseapp.com",
  projectId: "taskwave-9292",
  storageBucket: "taskwave-9292.firebasestorage.app",
  messagingSenderId: "931903380934",
  appId: "1:931903380934:web:f676c8d4edf1aa8d81a6c7"
};


// 🛑 Prevent multiple initialization
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);


// 🔁 Shared instances
const auth = getAuth(app);
const db = getFirestore(app);


// 🔥 CONNECT TO FIREBASE EMULATORS (LOCAL DEVELOPMENT ONLY)
// SECURITY: Only connect to emulators on localhost, never in production
if (
  typeof location !== "undefined" &&
  (location.hostname === "localhost" || location.hostname === "127.0.0.1")
) {
  console.log("🔧 Configuring Firebase to use local emulators...");
  console.log("⚠️ IMPORTANT: You must run 'firebase emulators:start' in terminal!");
  console.log("⚠️ If emulators are not running, registration/login will fail!");
  console.log("");

  // ✅ Connect to Auth emulator
  try {
    connectAuthEmulator(auth, "http://localhost:9199", {
      disableWarnings: true
    });
    console.log("✅ Auth emulator connection configured (port 9199)");
  } catch (authErr) {
    // Ignore if already connected
    if (!authErr.message || !authErr.message.includes("already been called")) {
      console.error("❌ Auth emulator connection failed:", authErr.message || authErr);
    }
  }

  // ✅ Connect to Firestore emulator
  try {
    connectFirestoreEmulator(db, "localhost", 8181);
    console.log("✅ Firestore emulator connection configured (port 8181)");
  } catch (firestoreErr) {
    // Ignore if already connected
    if (!firestoreErr.message || !firestoreErr.message.includes("already been called")) {
      console.error("❌ Firestore emulator connection failed:", firestoreErr.message || firestoreErr);
    }
  }

  console.log("");
  console.log("📝 To start emulators:");
  console.log("   1. Open terminal in project folder");
  console.log("   2. Run: firebase emulators:start");
  console.log("   3. Wait for 'All emulators ready!' message");
  console.log("   4. Keep terminal open and refresh this page");
  console.log("");
} else {
  // Production: Ensure we're NOT using emulators
  console.log("✅ Using production Firebase services");
}


// ✅ Final confirmation log
console.log("✅ Firebase core initialized (single instance)");


// 🔓 Exports
export { auth, db };
export { app };  // Export app for Cloud Functions
export { firebaseConfig };  // Export config for region consistency
