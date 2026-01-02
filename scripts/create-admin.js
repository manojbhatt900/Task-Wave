// scripts/create-admin.js
// Helper script to create admin account
// Run this in browser console on your deployed site or locally
// Or use Firebase Console to create the account manually

// Instructions:
// 1. Create account in Firebase Authentication Console (Authentication > Users > Add user)
// 2. Copy the UID
// 3. Run this function in browser console on your site (after signing in as any user):
//
// Example usage:
// await createAdminAccount('USER_UID_HERE', 'admin@example.com');

import { db } from '../assets/js/core/firebase.js';
import { doc, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

async function createAdminAccount(uid, email) {
  try {
    // SECURITY: Create admin document in Firestore
    const adminRef = doc(db, 'admins', uid);
    await setDoc(adminRef, {
      role: 'admin',
      email: email,
      createdAt: serverTimestamp()
    });
    
    console.log('✅ Admin account created successfully!');
    console.log('Admin UID:', uid);
    console.log('Admin Email:', email);
    return { success: true, uid, email };
  } catch (err) {
    console.error('❌ Failed to create admin account:', err);
    throw err;
  }
}

// Export for use
if (typeof window !== 'undefined') {
  window.createAdminAccount = createAdminAccount;
}

export { createAdminAccount };

