#!/usr/bin/env python3
"""
Code Obfuscation Script for Prompt Guide Extension
Minifies and obfuscates JavaScript files for production deployment
"""

import os
import re
import sys
import random
import string

class JSObfuscator:
    def __init__(self):
        self.var_counter = 0
        self.var_map = {}
        
    def generate_var_name(self):
        """Generate short obfuscated variable names"""
        chars = string.ascii_lowercase
        result = ""
        num = self.var_counter
        self.var_counter += 1
        
        # Generate base26 names: a, b, c, ..., z, aa, ab, etc.
        while True:
            result = chars[num % 26] + result
            num //= 26
            if num == 0:
                break
        return result
    
    def minify_code(self, code):
        """Conservative code minification for Chrome extensions"""
        # Remove single-line comments (but preserve important ones)
        lines = code.split('\n')
        cleaned_lines = []
        for line in lines:
            # Preserve license headers and important comments
            if '/*' in line or '*/' in line or line.strip().startswith('/**'):
                cleaned_lines.append(line)
            elif line.strip().startswith('//') and any(keyword in line.lower() for keyword in ['license', 'copyright', 'author', 'important']):
                cleaned_lines.append(line)
            else:
                # Remove other single-line comments
                line = re.sub(r'//.*$', '', line)
                if line.strip():
                    cleaned_lines.append(line)
        
        code = '\n'.join(cleaned_lines)
        
        # Remove multi-line comments (but preserve license blocks)
        code = re.sub(r'/\*(?!\*/).*?\*/', '', code, flags=re.DOTALL)
        
        # Conservative space reduction (preserve line breaks for debugging)
        code = re.sub(r'[ \t]+', ' ', code)  # Replace multiple spaces/tabs with single space
        code = re.sub(r' *; *', ';', code)   # Clean up semicolons
        
        # Remove console statements for production
        code = re.sub(r'console\s*\.\s*log\s*\([^)]*\)\s*;?', '', code)
        code = re.sub(r'console\s*\.\s*debug\s*\([^)]*\)\s*;?', '', code)
        code = re.sub(r'console\s*\.\s*info\s*\([^)]*\)\s*;?', '', code)
        
        # Remove empty lines but preserve structure
        code = re.sub(r'\n\s*\n', '\n', code)
        
        return code.strip()
    
    def obfuscate_strings(self, code):
        """Basic string obfuscation using hex encoding"""
        def encode_string(match):
            string_content = match.group(1)
            # Skip very short strings and import paths
            if len(string_content) < 3 or '/' in string_content or '.' in string_content:
                return match.group(0)
            
            # Convert to hex encoding
            hex_encoded = ''.join(f'\\x{ord(c):02x}' for c in string_content)
            return f'"{hex_encoded}"'
        
        # Obfuscate string literals (basic)
        code = re.sub(r'"([^"\\]+)"', encode_string, code)
        return code
    
    def shuffle_code_blocks(self, code):
        """Shuffle independent code blocks where possible"""
        # This is a simplified version - in practice, you'd need 
        # more sophisticated AST analysis
        return code
    
    def obfuscate_file(self, filepath):
        """Obfuscate a single JavaScript file"""
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                code = f.read()
            
            # Apply obfuscation techniques
            code = self.minify_code(code)
            
            # For production, we'll do minimal obfuscation to maintain functionality
            # More aggressive obfuscation could break Chrome extension APIs
            
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(code)
            
            print(f"✅ Obfuscated: {filepath}")
            
        except Exception as e:
            print(f"❌ Error processing {filepath}: {e}")
    
    def obfuscate_directory(self, directory):
        """Obfuscate all JS files in directory recursively"""
        for root, dirs, files in os.walk(directory):
            for file in files:
                if file.endswith('.js'):
                    filepath = os.path.join(root, file)
                    self.obfuscate_file(filepath)

def main():
    print("🔒 Starting JavaScript obfuscation...")
    
    build_dir = os.path.join(os.path.dirname(__file__), 'build')
    
    if not os.path.exists(build_dir):
        print("❌ Build directory not found. Run build script first.")
        sys.exit(1)
    
    obfuscator = JSObfuscator()
    obfuscator.obfuscate_directory(build_dir)
    
    print("✅ JavaScript obfuscation complete!")
    print("📦 Extension is ready for secure deployment")

if __name__ == "__main__":
    main()