@echo off
echo 🚀 Building Prompt Guide Extension for Production...

REM Clean and create build directory
if exist build rmdir /s /q build
mkdir build

REM Copy production files (excluding development/test files)
xcopy /E /I assets build\assets
copy content.js build\
copy manifest.json build\
copy options.html build\
copy options.css build\
copy options.js build\
copy popup.html build\
copy popup.css build\
copy saved_prompts.html build\
copy saved_prompts.js build\
copy saved_prompts.css build\
copy service_worker.js build\
copy sidebar.css build\
copy sidebar.html build\
copy sidebar.js build\
copy styles.css build\
xcopy /E /I lib build\lib

echo ✅ Extension built in .\build directory

echo ℹ️ Files copied without obfuscation for maximum Chrome extension compatibility
echo 📦 Ready for Chrome Web Store packaging
echo.
echo Next steps:
echo 1. Test the extension by loading .\build in Chrome developer mode
echo 2. Zip the .\build directory for Chrome Web Store submission
echo 3. Update store listing with new features

pause