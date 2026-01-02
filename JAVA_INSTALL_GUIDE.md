# ☕ Java Installation Guide for Firebase Emulators

## ❌ Error:
```
Error: Could not spawn `java -version`. Please make sure Java is installed and on your system PATH.
```

## ✅ Solution: Install Java

Firebase emulators (especially Firestore) require Java to run.

---

## Method 1: Install Java JDK (Recommended)

### Step 1: Download Java
1. Go to: https://adoptium.net/
2. Click "Latest LTS Release" (Java 21 or Java 17)
3. Select:
   - **Operating System:** Windows
   - **Architecture:** x64 (for 64-bit Windows)
   - **Package Type:** JDK
4. Click "Download"

### Step 2: Install Java
1. Run the downloaded `.msi` file
2. Follow installation wizard
3. **IMPORTANT:** Check "Add to PATH" option during installation
4. Complete installation

### Step 3: Verify Installation
Open new terminal and run:
```bash
java -version
```

You should see:
```
openjdk version "21.x.x" ...
```

### Step 4: Restart Terminal
- Close all terminal windows
- Open new terminal
- Navigate to project: `cd C:\Users\manoj\Downloads\project-root`
- Run: `firebase emulators:start`

---

## Method 2: Quick Install via Chocolatey (If you have it)

```bash
choco install openjdk
```

---

## Method 3: Manual PATH Setup (If Java installed but not found)

1. Find Java installation folder (usually `C:\Program Files\Java\jdk-21\bin`)
2. Add to PATH:
   - Win + R → `sysdm.cpl` → Enter
   - Advanced tab → Environment Variables
   - System Variables → Path → Edit
   - Add: `C:\Program Files\Java\jdk-21\bin`
   - OK all dialogs
3. Restart terminal

---

## ✅ After Java Installation:

1. **Close all terminals**
2. **Open new terminal**
3. **Verify Java:**
   ```bash
   java -version
   ```
4. **Start emulators:**
   ```bash
   cd C:\Users\manoj\Downloads\project-root
   firebase emulators:start
   ```

---

## 🎯 Expected Output After Java Install:

```
✔  All emulators ready!
✔  auth: Authentication emulator running at http://localhost:9199
✔  firestore: Firestore emulator running at http://localhost:8181
✔  hosting: Local server: http://localhost:5000
```

---

## ⚠️ Troubleshooting:

### Java installed but still not found?
1. Restart computer
2. Open new terminal
3. Try again

### Still not working?
1. Check PATH: `echo %PATH%` (should contain Java)
2. Reinstall Java with "Add to PATH" option checked
3. Restart computer

