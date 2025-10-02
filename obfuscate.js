/**
 * Code Obfuscation Utility for Prompt Guide Extension
 * Minifies and obfuscates JavaScript files for production
 */

const fs = require("fs");
const path = require("path");

// Simple obfuscation mappings
const variableMap = new Map();
const functionMap = new Map();
let counter = 0;

// Generate obfuscated names
function getObfuscatedName(prefix = "a") {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let result = prefix;
  let num = counter++;
  while (num > 0) {
    result += chars[num % chars.length];
    num = Math.floor(num / chars.length);
  }
  return result;
}

// Basic obfuscation function
function obfuscateCode(code) {
  // Remove comments
  code = code.replace(/\/\*[\s\S]*?\*\//g, "");
  code = code.replace(/\/\/.*$/gm, "");

  // Remove extra whitespace
  code = code.replace(/\s+/g, " ");
  code = code.replace(/;\s+/g, ";");
  code = code.replace(/{\s+/g, "{");
  code = code.replace(/}\s+/g, "}");

  // Obfuscate common variable patterns (basic)
  const patterns = [
    { regex: /\bconsole\.log\b/g, replacement: "" },
    { regex: /\bconsole\.debug\b/g, replacement: "" },
    { regex: /\bconsole\.info\b/g, replacement: "" },
  ];

  patterns.forEach(({ regex, replacement }) => {
    code = code.replace(regex, replacement);
  });

  // Remove empty console calls
  code = code.replace(/console\s*\.\s*[a-zA-Z]+\s*\([^)]*\)\s*;?/g, "");

  return code.trim();
}

// Process a JavaScript file
function processFile(filePath) {
  try {
    const code = fs.readFileSync(filePath, "utf8");
    const obfuscated = obfuscateCode(code);
    fs.writeFileSync(filePath, obfuscated, "utf8");
    console.log(`✅ Obfuscated: ${filePath}`);
  } catch (error) {
    console.error(`❌ Error processing ${filePath}:`, error.message);
  }
}

// Process directory recursively
function processDirectory(dirPath) {
  const items = fs.readdirSync(dirPath);

  items.forEach((item) => {
    const fullPath = path.join(dirPath, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (item.endsWith(".js")) {
      processFile(fullPath);
    }
  });
}

// Main execution
console.log("🔒 Starting code obfuscation...");

const buildDir = path.join(__dirname, "build");
if (fs.existsSync(buildDir)) {
  processDirectory(buildDir);
  console.log("✅ Code obfuscation complete!");
} else {
  console.error("❌ Build directory not found. Run build script first.");
}
