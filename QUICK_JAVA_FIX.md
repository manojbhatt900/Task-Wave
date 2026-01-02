# ⚡ QUICK JAVA FIX

## Problem:
```
Error: Could not spawn `java -version`
```

## ✅ Quick Solution (5 Minutes):

### Step 1: Download Java
**Direct Download Link:**
- Go to: https://adoptium.net/temurin/releases/
- Click on **"Windows x64"** under **"21 LTS"** or **"17 LTS"**
- Download the `.msi` installer

**OR use direct link:**
- Java 21: https://adoptium.net/temurin/releases/?version=21
- Java 17: https://adoptium.net/temurin/releases/?version=17

### Step 2: Install
1. Run downloaded `.msi` file
2. Click "Next" → "Next" → "Install"
3. **IMPORTANT:** Make sure "Add to PATH" is checked ✅
4. Wait for installation to complete
5. Click "Finish"

### Step 3: Verify
1. **Close all terminal windows**
2. **Open NEW terminal** (VS Code terminal या Command Prompt)
3. Run:
   ```bash
   java -version
   ```
4. Should show Java version (like `openjdk version "21.x.x"`)

### Step 4: Start Emulators
```bash
cd C:\Users\manoj\Downloads\project-root
firebase emulators:start
```

---

## ✅ Success Check:

After Java install, you should see:
```
✔  All emulators ready!
```

Then registration will work! 🎉

---

## 🔴 Still Not Working?

1. **Restart computer** (Java PATH needs system restart)
2. Open new terminal
3. Try `java -version` again
4. If works, then `firebase emulators:start`

