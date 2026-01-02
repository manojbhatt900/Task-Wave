# Admin Account Setup Guide

## Problem: "auth/invalid-credential" Error

This error occurs when:
1. The email/password is incorrect, OR
2. The admin account doesn't exist in Firebase Authentication, OR
3. The admin document doesn't exist in Firestore

## Solution: Create Admin Account

### Method 1: Using Firebase Console (Recommended)

1. **Create Authentication Account:**
   - Go to Firebase Console → Authentication → Users
   - Click "Add user"
   - Enter email (e.g., `admin@example.com`)
   - Enter password (min 6 characters)
   - Click "Add user"
   - **Copy the User UID** (you'll need it in step 2)

2. **Create Admin Document in Firestore:**
   - Go to Firebase Console → Firestore Database
   - Navigate to `admins` collection (create if doesn't exist)
   - Click "Add document"
   - Use the **UID from step 1** as the Document ID
   - Add these fields:
     ```
     role: "admin" (string)
     email: "admin@example.com" (string)
     createdAt: (timestamp - auto-generated)
     ```
   - Click "Save"

3. **Test Login:**
   - Go to `/admin/login.html`
   - Use the email and password from step 1
   - You should be redirected to admin dashboard

### Method 2: Using Browser Console

1. First, create the Firebase Authentication account (Method 1, Step 1)

2. Sign in to your site with ANY account (user or worker)

3. Open browser console (F12)

4. Run this code:
   ```javascript
   // Replace with actual values
   const adminUid = 'PASTE_UID_FROM_FIREBASE_AUTH';
   const adminEmail = 'admin@example.com';
   
   // Import Firestore functions
   import { db } from '/assets/js/core/firebase.js';
   import { doc, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';
   
   // Create admin document
   const adminRef = doc(db, 'admins', adminUid);
   await setDoc(adminRef, {
     role: 'admin',
     email: adminEmail,
     createdAt: serverTimestamp()
   });
   
   console.log('✅ Admin account created!');
   ```

### Method 3: Using Cloud Function (Advanced)

You can create a Cloud Function that creates admin accounts. This requires Firebase Admin SDK.

## Security Notes

- Admin accounts are checked by Firestore rules
- Only users with `admins/{uid}` document can access admin dashboard
- Admin documents should be created via Firebase Console or trusted backend
- Never create admin accounts from client-side code in production

## Troubleshooting

**Error: "Access denied: not an admin account"**
- The user exists in Firebase Auth but not in Firestore `admins` collection
- Solution: Create the admin document (Method 1, Step 2)

**Error: "auth/invalid-credential"**
- Wrong email/password, OR account doesn't exist in Firebase Auth
- Solution: Check credentials or create account in Firebase Auth

**Error: "User not found"**
- Account doesn't exist in Firebase Authentication
- Solution: Create account in Firebase Console (Method 1, Step 1)

## Quick Checklist

- [ ] Admin account created in Firebase Authentication
- [ ] Admin document created in Firestore `admins/{uid}` collection
- [ ] Document has `role: "admin"` field
- [ ] Email matches the authentication email
- [ ] Firestore rules allow admin access (already configured)

## Need Help?

Check Firebase Console logs for detailed error messages.

