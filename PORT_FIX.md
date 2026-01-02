# 🔧 Port 5000 Already in Use - Fix

## ❌ Error:
```
Error: Could not start Hosting Emulator, port taken.
Port 5000 is not open on 127.0.0.1
```

## ✅ Solution 1: Kill the Process (Quick Fix)

### Step 1: Find Process Using Port 5000
```bash
netstat -ano | findstr :5000
```

### Step 2: Kill the Process
```bash
taskkill /PID <PROCESS_ID> /F
```

**Example:**
```bash
taskkill /PID 30924 /F
```

### Step 3: Start Emulators Again
```bash
firebase emulators:start
```

---

## ✅ Solution 2: Use Different Port (Alternative)

If you can't kill the process, use a different port:

### Step 1: Edit `firebase.json`
Change hosting port from 5000 to 5002:

```json
{
  "emulators": {
    "hosting": {
      "host": "127.0.0.1",
      "port": 5002
    }
  }
}
```

### Step 2: Update Your Browser URL
Use: `http://localhost:5002` instead of `http://localhost:5000`

### Step 3: Start Emulators
```bash
firebase emulators:start
```

---

## 🔍 Why This Happens?

Port 5000 is already being used by:
- Previous Firebase emulator instance (not closed properly)
- Another development server
- VS Code Live Server
- Other web server

---

## ✅ Best Practice:

1. **Always close emulators properly:**
   - Press `Ctrl+C` in terminal where emulators are running
   - Wait for "Shutting down emulators" message

2. **Check for running processes:**
   ```bash
   netstat -ano | findstr :5000
   ```

3. **Kill all Firebase processes:**
   ```bash
   taskkill /F /IM firebase.exe
   ```

---

## 🎯 After Fix:

Once port 5000 is free, you should see:
```
✔  hosting: Local server: http://localhost:5000
✔  All emulators ready!
```

