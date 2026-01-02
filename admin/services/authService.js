// admin/services/authService.js
// Auth service for admin dashboard

import { auth } from '../../assets/js/core/firebase.js';
import { requireAdmin } from '../../assets/js/core/guard.js';

// Check if user is admin
export function checkAdminAuth() {
  return new Promise((resolve, reject) => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      unsubscribe();
      if (user) {
        // Verify admin role
        requireAdmin();
        resolve(user);
      } else {
        reject(new Error('User not authenticated'));
      }
    });
  });
}

// Get current admin user
export function getCurrentAdmin() {
  return auth.currentUser;
}



