# Firebase Emulators Start Guide

## Problem
Error: `ERR_CONNECTION_REFUSED` on port 9199 (Auth emulator)

## Solution

### Step 1: Stop any running emulators
```bash
# Press Ctrl+C to stop current emulators
```

### Step 2: Start ALL emulators
```bash
firebase emulators:start
```

This will start:
- Auth emulator on port 9199 ✅
- Firestore emulator on port 8181 ✅
- Hosting emulator on port 5000 ✅
- Functions emulator on port 5001 ✅
- Emulator UI on port 4000 ✅

### Step 3: Wait for all emulators to start
You should see:
```
✔  All emulators ready!
```

### Step 4: Access your app
- App: http://localhost:5000
- Emulator UI: http://localhost:4000

## Important Notes

1. **DO NOT use `firebase emulators:start --only hosting`** - This will only start hosting, not Auth/Firestore

2. **All emulators must be running** for registration/login to work

3. **Google Sign-in** works with emulators automatically - no additional setup needed

## Troubleshooting

If port 9199 is already in use:
```bash
# Find and kill process on port 9199
netstat -ano | findstr :9199
taskkill /PID <PID> /F
```

Then restart emulators:
```bash
firebase emulators:start
```

