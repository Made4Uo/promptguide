@echo off
echo 🔒 Starting JavaScript minification...

REM Check if build directory exists
if not exist build (
    echo ❌ Build directory not found. Run build script first.
    exit /b 1
)

REM Create a simple PowerShell command to remove console statements
powershell -Command "Get-ChildItem build -Recurse -Filter '*.js' | ForEach-Object { $content = Get-Content $_.FullName -Raw; $content = $content -replace 'console\.log\([^)]*\);?', ''; $content = $content -replace 'console\.debug\([^)]*\);?', ''; $content = $content -replace 'console\.info\([^)]*\);?', ''; $content = $content -replace '//.*$', '', 'Multiline'; $content = $content -replace '\s+', ' '; Set-Content $_.FullName $content.Trim(); Write-Host 'Minified:' $_.FullName }"

echo ✅ JavaScript minification complete!
echo 📦 Extension is ready for deployment