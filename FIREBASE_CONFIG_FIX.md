# Firebase 400 Error Fix Guide

## Problem: "Failed to load resource: the server responded with a status of 400"

This error occurs when Firebase Authentication API returns a 400 Bad Request. This usually means:

1. **API Key Restrictions** - Your API key might be restricted in Google Cloud Console
2. **Authorized Domains** - Your domain might not be authorized
3. **CORS Issues** - Cross-origin requests might be blocked
4. **Invalid Configuration** - Firebase config might be incorrect

## Solution Steps

### Step 1: Check Firebase Console Settings

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project: `taskwave-9292`
3. Go to **Authentication** → **Settings** → **Authorized domains**
4. Make sure these domains are added:
   - `taskwave-9292.web.app`
   - `taskwave-9292.firebaseapp.com`
   - `localhost` (for development)
   - Your custom domain (if any)

### Step 2: Check API Key Restrictions

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select project: `taskwave-9292`
3. Go to **APIs & Services** → **Credentials**
4. Find your API key: `AIzaSyCcFMGRHOLJuDlSzpbrNbnqefc5oHR0nFw`
5. Click on it to edit
6. Check **Application restrictions**:
   - If set to "HTTP referrers", make sure your domains are listed
   - If set to "None", that's fine for development
7. Check **API restrictions**:
   - Make sure "Identity Toolkit API" is enabled
   - Or set to "Don't restrict key" for testing

### Step 3: Enable Required APIs

Make sure these APIs are enabled in Google Cloud Console:

1. **Identity Toolkit API** (required for Firebase Auth)
2. **Firebase Authentication API**
3. **Cloud Firestore API**

To enable:
- Go to **APIs & Services** → **Library**
- Search for each API
- Click "Enable"

### Step 4: Verify Firebase Config

Check that your `assets/js/core/firebase.js` has correct config:

```javascript
const firebaseConfig = {
  apiKey: "AIzaSyCcFMGRHOLJuDlSzpbrNbnqefc5oHR0nFw",
  authDomain: "taskwave-9292.firebaseapp.com",
  projectId: "taskwave-9292",
  storageBucket: "taskwave-9292.firebasestorage.app",
  messagingSenderId: "931903380934",
  appId: "1:931903380934:web:f676c8d4edf1aa8d81a6c7"
};
```

### Step 5: Check Browser Console

1. Open browser DevTools (F12)
2. Go to **Network** tab
3. Try to login again
4. Look for the failed request
5. Check the **Request URL** and **Response** for more details

### Step 6: Test with Different Browser/Incognito

Sometimes browser extensions or cached data can cause issues:
- Try incognito/private mode
- Clear browser cache
- Try different browser

## Quick Fix Checklist

- [ ] Authorized domains include your deployed domain
- [ ] API key restrictions allow your domain
- [ ] Identity Toolkit API is enabled
- [ ] Firebase config is correct
- [ ] Browser cache cleared
- [ ] No browser extensions blocking requests

## Common Causes

1. **Domain Not Authorized**
   - Fix: Add domain in Firebase Console → Authentication → Settings

2. **API Key Restricted**
   - Fix: Update restrictions in Google Cloud Console

3. **API Not Enabled**
   - Fix: Enable Identity Toolkit API

4. **CORS Issues**
   - Fix: Check authorized domains match exactly

## Still Not Working?

1. Check Firebase Console → Authentication → Users
   - Make sure you can see/create users there
   - If not, there's a project-level issue

2. Check Firebase Console → Project Settings → General
   - Verify your app is registered
   - Check if API key matches

3. Try creating a test user in Firebase Console
   - If that works, the issue is with login code
   - If that fails, the issue is with Firebase setup

## Need More Help?

Check these resources:
- [Firebase Auth Troubleshooting](https://firebase.google.com/docs/auth/web/troubleshooting)
- [API Key Restrictions](https://cloud.google.com/docs/authentication/api-keys)
- [Firebase Console](https://console.firebase.google.com/)

