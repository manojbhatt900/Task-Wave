# 🔧 Firebase Emulator Connection Fix

## ❌ Error
```
ERR_CONNECTION_REFUSED on localhost:9199
Firebase: Error (auth/network-request-failed)
```

## ✅ Solution

### Problem
Auth emulator (port 9199) is not running. Only hosting emulator is running.

### Fix Steps

1. **Stop current emulators** (if running)
   - Press `Ctrl+C` in terminal where emulators are running

2. **Start ALL emulators** (not just hosting)
   ```bash
   firebase emulators:start
   ```

   **OR use the batch file:**
   ```bash
   start-all-emulators.bat
   ```

3. **Wait for all emulators to start**
   You should see:
   ```
   ✔  All emulators ready!
   i  Emulator UI logging to http://localhost:4000
   ```

4. **Verify all services are running:**
   - ✅ Auth: http://localhost:9199
   - ✅ Firestore: http://localhost:8181
   - ✅ Hosting: http://localhost:5000
   - ✅ Functions: http://localhost:5001
   - ✅ Emulator UI: http://localhost:4000

5. **Test registration:**
   - Go to: http://localhost:5000/user/register.html
   - Try creating an account
   - Google Sign-in should also work now

## ⚠️ Important Notes

### DO NOT use:
```bash
firebase emulators:start --only hosting
```
This only starts hosting, not Auth/Firestore!

### ALWAYS use:
```bash
firebase emulators:start
```
This starts ALL required emulators.

## 🔍 Verify Emulators are Running

Check in terminal output for:
```
✔  All emulators ready!
✔  ui: Emulator UI logging to http://localhost:4000
✔  auth: Authentication emulator running at http://localhost:9199
✔  firestore: Firestore emulator running at http://localhost:8181
✔  hosting: Local server: http://localhost:5000
✔  functions: Functions emulator running at http://localhost:5001
```

## 🐛 Troubleshooting

### Port already in use?
```bash
# Windows
netstat -ano | findstr :9199
taskkill /PID <PID> /F

# Then restart
firebase emulators:start
```

### Still not working?
1. Check Firebase CLI is installed: `firebase --version`
2. Check you're logged in: `firebase login`
3. Verify firebase.json has correct emulator config
4. Restart terminal and try again

## 📝 Google Sign-in

Google Sign-in works automatically with emulators - no additional setup needed!
Just make sure all emulators are running.

