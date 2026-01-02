# 🔴 URGENT: Start Firebase Emulators

## Problem
Registration/Login is failing because **Firebase emulators are NOT running**.

## ✅ Quick Solution

### Option 1: Double-click the batch file (Easiest)
1. Find file: `START_EMULATORS_NOW.bat`
2. Double-click it
3. Wait for "All emulators ready!" message
4. **Keep the window open!**
5. Refresh browser and try registration again

### Option 2: Use Command Line
1. Open terminal (Win+R → type `cmd` → Enter)
2. Navigate to project folder:
   ```bash
   cd C:\Users\manoj\Downloads\project-root
   ```
3. Run:
   ```bash
   firebase emulators:start
   ```
4. Wait for: `✔  All emulators ready!`
5. **Keep terminal open!**
6. Refresh browser

---

## ✅ How to Verify It's Working

After starting emulators, check terminal for:
```
✔  auth: Authentication emulator running at http://localhost:9199
✔  firestore: Firestore emulator running at http://localhost:8181
✔  hosting: Local server: http://localhost:5000
```

**If you see these ✅ marks, emulators are running!**

---

## ⚠️ Important Notes

1. **DO NOT close the terminal/window** - Emulators stop when you close it
2. **DO NOT use** `firebase emulators:start --only hosting` - This only starts hosting, not Auth!
3. **ALWAYS use** `firebase emulators:start` - This starts everything

---

## 🧪 Test After Starting

1. Go to: http://localhost:5000/user/register.html
2. Try creating an account
3. Should work now! ✅

---

## 🔍 Still Not Working?

1. Check if port 9199 is free:
   ```bash
   netstat -ano | findstr :9199
   ```
   If something is running, kill it or restart computer

2. Make sure Firebase CLI is installed:
   ```bash
   firebase --version
   ```
   If not installed: `npm install -g firebase-tools`

3. Make sure you're logged in:
   ```bash
   firebase login
   ```

