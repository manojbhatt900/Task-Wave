@echo off
echo ========================================
echo   Firebase Emulators Starting...
echo ========================================
echo.
echo This will start ALL required emulators:
echo   - Auth Emulator (port 9199)
echo   - Firestore Emulator (port 8181)
echo   - Hosting Emulator (port 5000)
echo   - Functions Emulator (port 5001)
echo   - Emulator UI (port 4000)
echo.
echo ========================================
echo.
pause
firebase emulators:start
pause

