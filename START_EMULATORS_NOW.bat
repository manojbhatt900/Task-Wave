@echo off
cls
echo.
echo ============================================================
echo     FIREBASE EMULATORS - STARTING NOW
echo ============================================================
echo.
echo This will start ALL required emulators:
echo   - Auth Emulator (port 9199) - REQUIRED for login/registration
echo   - Firestore Emulator (port 8181) - REQUIRED for database
echo   - Hosting Emulator (port 5000) - Web server
echo   - Functions Emulator (port 5001) - Cloud functions
echo   - Emulator UI (port 4000) - Management interface
echo.
echo ============================================================
echo.
echo IMPORTANT: Keep this window OPEN while using the app!
echo.
echo Starting emulators in 3 seconds...
timeout /t 3 /nobreak >nul
echo.
echo.

firebase emulators:start

pause

