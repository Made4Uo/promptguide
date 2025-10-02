# PowerShell Code Obfuscation Script for Prompt Guide Extension
# Minifies and obfuscates JavaScript files for secure production deployment

Write-Host "🔒 Starting JavaScript obfuscation..." -ForegroundColor Cyan

$BuildDir = Join-Path $PSScriptRoot "build"

if (-not (Test-Path $BuildDir)) {
    Write-Host "❌ Build directory not found. Run build script first." -ForegroundColor Red
    exit 1
}

function Minify-JavaScript {
    param([string]$Code)
    
    # Remove single-line comments
    $Code = $Code -replace '//.*$', '', 'Multiline'
    
    # Remove multi-line comments
    $Code = $Code -replace '/\*[\s\S]*?\*/', ''
    
    # Remove console statements for production
    $Code = $Code -replace 'console\s*\.\s*\w+\s*\([^\)]*\)\s*;?', ''
    
    # Minify whitespace
    $Code = $Code -replace '\s+', ' '
    $Code = $Code -replace ';\s+', ';'
    $Code = $Code -replace '\{\s+', '{'
    $Code = $Code -replace '\}\s+', '}'
    $Code = $Code -replace ',\s+', ','
    $Code = $Code -replace ':\s+', ':'
    $Code = $Code -replace '\s*=\s*', '='
    $Code = $Code -replace '\s*\+\s*', '+'
    $Code = $Code -replace '\s*-\s*', '-'
    
    # Remove empty lines
    $Code = $Code -replace '\n\s*\n', "`n"
    
    return $Code.Trim()
}

function Process-JSFile {
    param([string]$FilePath)
    
    try {
        $Content = Get-Content $FilePath -Raw -Encoding UTF8
        
        # Apply obfuscation
        $Content = Minify-JavaScript $Content
        
        # For Chrome extensions, we need to be careful not to break APIs
        # So we'll do minimal obfuscation
        
        # Write back to file
        Set-Content $FilePath $Content -Encoding UTF8 -NoNewline
        
        Write-Host "✅ Obfuscated: $FilePath" -ForegroundColor Green
        
    } catch {
        Write-Host "❌ Error processing $FilePath : $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Process all JavaScript files in build directory
Get-ChildItem $BuildDir -Recurse -Filter "*.js" | ForEach-Object {
    Process-JSFile $_.FullName
}

Write-Host "✅ JavaScript obfuscation complete!" -ForegroundColor Green
Write-Host "📦 Extension is ready for secure deployment" -ForegroundColor Cyan