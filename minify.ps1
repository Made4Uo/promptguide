# Simple JavaScript Minifier for Prompt Guide Extension
Write-Host "🔒 Starting JavaScript minification..." -ForegroundColor Cyan

$BuildDir = Join-Path $PSScriptRoot "build"

if (-not (Test-Path $BuildDir)) {
    Write-Host "❌ Build directory not found. Run build script first." -ForegroundColor Red
    exit 1
}

function Minify-JSFile {
    param([string]$FilePath)
    
    try {
        $Content = Get-Content $FilePath -Raw -Encoding UTF8
        
        # Remove console statements (simple approach)
        $Content = $Content.Replace('console.log(', '`//console.log(')
        $Content = $Content.Replace('console.debug(', '`//console.debug(')
        $Content = $Content.Replace('console.info(', '`//console.info(')
        $Content = $Content.Replace('Logger.debug(', '`//Logger.debug(')
        $Content = $Content.Replace('Logger.info(', '`//Logger.info(')
        $Content = $Content.Replace('Logger.success(', '`//Logger.success(')
        
        # Remove lines that start with //
        $Lines = $Content -split "`r?`n"
        $CleanLines = @()
        foreach ($Line in $Lines) {
            $TrimmedLine = $Line.Trim()
            if (-not $TrimmedLine.StartsWith('`//') -and $TrimmedLine -ne '') {
                $CleanLines += $Line
            }
        }
        $Content = $CleanLines -join "`n"
        
        # Basic space reduction
        $Content = $Content -replace '  +', ' '
        $Content = $Content -replace ' ;', ';'
        $Content = $Content -replace '; ', ';'
        
        # Write back to file
        Set-Content $FilePath $Content.Trim() -Encoding UTF8 -NoNewline
        
        $RelativePath = $FilePath.Replace($BuildDir, ".\build")
        Write-Host "✅ Minified: $RelativePath" -ForegroundColor Green
        
    } catch {
        Write-Host "❌ Error processing $FilePath : $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Process all JavaScript files
Get-ChildItem $BuildDir -Recurse -Filter "*.js" | ForEach-Object {
    Minify-JSFile $_.FullName
}

Write-Host "✅ JavaScript minification complete!" -ForegroundColor Green
Write-Host "📦 Extension is ready for deployment" -ForegroundColor Cyan