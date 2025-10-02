#!/bin/bash

# Production build script for Prompt Guide Extension
echo "🚀 Building Prompt Guide Extension for Production..."

# Create build directory
mkdir -p build

# Copy production files (excluding development/test files)
cp -r assets build/
cp content.js build/
cp manifest.json build/
cp options.html build/
cp options.js build/
cp popup.html build/
cp popup.js build/
cp saved_prompts.html build/
cp saved_prompts.js build/
cp service_worker.js build/
cp sidebar.css build/
cp sidebar.html build/
cp sidebar.js build/
cp styles.css build/
cp -r lib build/

echo "✅ Extension built in ./build directory"

echo "🔒 Starting code obfuscation..."
python3 obfuscate.py

echo "📦 Ready for Chrome Web Store packaging"
echo ""
echo "Next steps:"
echo "1. Test the extension by loading ./build in Chrome developer mode"
echo "2. Zip the ./build directory for Chrome Web Store submission"
echo "3. Update store listing with new features"