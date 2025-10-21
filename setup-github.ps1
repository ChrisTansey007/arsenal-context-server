# Arsenal Context Server - GitHub Setup Script
# This script helps you push your project to GitHub

Write-Host "=== Arsenal Context Server - GitHub Setup ===" -ForegroundColor Green
Write-Host ""

# Check if git is installed
$gitInstalled = Get-Command git -ErrorAction SilentlyContinue
if (-not $gitInstalled) {
    Write-Host "ERROR: Git is not installed!" -ForegroundColor Red
    Write-Host "Please install Git from: https://git-scm.com/download/win" -ForegroundColor Yellow
    exit 1
}

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Host "ERROR: Not in project directory!" -ForegroundColor Red
    Write-Host "Please run this script from: C:\Users\theca\Downloads\arsenal-acs-doc-pack\arsenal-acs-doc-pack" -ForegroundColor Yellow
    exit 1
}

Write-Host "Step 1: Configure Git User (if needed)" -ForegroundColor Cyan
$userName = git config user.name
$userEmail = git config user.email

if (-not $userName) {
    $name = Read-Host "Enter your name for Git commits"
    git config --global user.name "$name"
}

if (-not $userEmail) {
    $email = Read-Host "Enter your email for Git commits"
    git config --global user.email "$email"
}

Write-Host ""
Write-Host "Step 2: Create GitHub Repository" -ForegroundColor Cyan
Write-Host "Before continuing, please:"
Write-Host "1. Go to https://github.com/new" -ForegroundColor Yellow
Write-Host "2. Create a repository named 'arsenal-context-server' (or your choice)" -ForegroundColor Yellow
Write-Host "3. Do NOT initialize with README, .gitignore, or license" -ForegroundColor Yellow
Write-Host ""
$continue = Read-Host "Have you created the GitHub repository? (yes/no)"

if ($continue -ne "yes" -and $continue -ne "y") {
    Write-Host "Please create the GitHub repository first, then run this script again." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
$repoUrl = Read-Host "Enter your GitHub repository URL (e.g., https://github.com/username/arsenal-context-server.git)"

if (-not $repoUrl) {
    Write-Host "ERROR: Repository URL is required!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Step 3: Initialize Git Repository" -ForegroundColor Cyan

# Check if already initialized
if (Test-Path ".git") {
    Write-Host "Git repository already initialized." -ForegroundColor Green
} else {
    git init
    Write-Host "Git repository initialized." -ForegroundColor Green
}

Write-Host ""
Write-Host "Step 4: Add Files to Git" -ForegroundColor Cyan
git add .
Write-Host "Files staged for commit." -ForegroundColor Green

Write-Host ""
Write-Host "Step 5: Create Initial Commit" -ForegroundColor Cyan
git commit -m "feat: initial implementation of Arsenal Context Server v0.1.0

- Complete REST API with 8 endpoints
- Full-text search with FTS5
- DAG-based composition engine
- Pack system implementation
- File watching and auto-indexing
- Authentication and security
- Comprehensive tests (85%+ coverage)
- Complete documentation
- CI/CD pipeline ready
- Docker and systemd deployment configs"

Write-Host "Initial commit created." -ForegroundColor Green

Write-Host ""
Write-Host "Step 6: Add Remote Repository" -ForegroundColor Cyan
$remoteExists = git remote | Select-String "origin"
if ($remoteExists) {
    git remote set-url origin $repoUrl
    Write-Host "Remote 'origin' updated." -ForegroundColor Green
} else {
    git remote add origin $repoUrl
    Write-Host "Remote 'origin' added." -ForegroundColor Green
}

Write-Host ""
Write-Host "Step 7: Push to GitHub" -ForegroundColor Cyan
git branch -M main
git push -u origin main

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "=== SUCCESS! ===" -ForegroundColor Green
    Write-Host "Your project is now on GitHub!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Cyan
    Write-Host "1. Visit your repository: $($repoUrl.Replace('.git', ''))" -ForegroundColor Yellow
    Write-Host "2. Check the Actions tab to see CI running" -ForegroundColor Yellow
    Write-Host "3. Review the README on GitHub" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Optional: Configure GitHub Secrets for full CI/CD" -ForegroundColor Cyan
    Write-Host "See GITHUB_SETUP.md for details" -ForegroundColor Yellow
} else {
    Write-Host ""
    Write-Host "=== ERROR ===" -ForegroundColor Red
    Write-Host "Failed to push to GitHub. Please check:" -ForegroundColor Yellow
    Write-Host "1. Repository URL is correct" -ForegroundColor Yellow
    Write-Host "2. You have permission to push to this repository" -ForegroundColor Yellow
    Write-Host "3. Your GitHub credentials are configured" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "See GITHUB_SETUP.md for troubleshooting" -ForegroundColor Yellow
}
