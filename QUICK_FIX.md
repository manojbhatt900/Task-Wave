# 🚨 QUICK FIX - Emulator Not Running

## ❌ Error:
```
ERR_CONNECTION_REFUSED on localhost:9199
```

## ✅ Solution (3 Steps):

### Step 1: Open Terminal/Command Prompt
- Press `Win + R`
- Type `cmd` and press Enter
- OR use VS Code terminal: `Ctrl + `` (backtick)

### Step 2: Navigate to Project Folder
```bash
cd C:\Users\manoj\Downloads\project-root
```

### Step 3: Start Emulators
```bash
firebase emulators:start
```

**Wait for this message:**
```
✔  All emulators ready!
```

### Step 4: Keep Terminal Open
**DO NOT close the terminal!** Emulators only run while terminal is open.

### Step 5: Refresh Browser
Refresh the registration page and try again.

---

## 🔍 Verify Emulators are Running

Check terminal for:
```
✔  auth: Authentication emulator running at http://localhost:9199
✔  firestore: Firestore emulator running at http://localhost:8181
✔  hosting: Local server: http://localhost:5000
```

**If you see these messages, emulators are running!**

---

## ⚠️ Common Mistakes:

1. ❌ **Using `firebase emulators:start --only hosting`**
   - This ONLY starts hosting, not Auth/Firestore
   - ✅ **Use:** `firebase emulators:start` (no flags)

2. ❌ **Closing the terminal**
   - Emulators stop when terminal closes
   - ✅ **Keep terminal open!**

3. ❌ **Port already in use**
   - Another process might be using port 9199
   - ✅ **Fix:** Close other Firebase instances or restart computer

---

## 🎯 Test After Starting:

1. Go to: http://localhost:5000/user/register.html
2. Try creating account - should work now!
3. Google Sign-in should also work

