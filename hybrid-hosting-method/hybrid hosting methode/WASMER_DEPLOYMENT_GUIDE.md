# Wasmer Edge Deployment Guide

## Overview
This guide will help you deploy the Bundesliga app to Wasmer Edge using the provided Wasmer token.

## Prerequisites

1. **Wasmer CLI installed**
   - Download from: https://github.com/wasmerio/wasmer/releases/latest
   - Extract the zip file to a known location
   - Add the `wasmer.exe` to your PATH

2. **Wasmer token**
   - Token: `wap_eb042df088fe4f1daaae8c8825cd8d959a932d60c03843a380f468a43fa55c27`

3. **Telegram Bot Token and Chat ID**
   - You need to set these as secrets in Wasmer

## Deployment Steps

### Step 1: Install Wasmer CLI

1. Download the latest Wasmer Windows release:
   ```
   https://github.com/wasmerio/wasmer/releases/latest/download/wasmer-windows-amd64.zip
   ```

2. Extract the zip file to a permanent location (e.g., `C:\Program Files\Wasmer`)

3. Add Wasmer to your PATH:
   - Windows: Add `C:\Program Files\Wasmer` to your system PATH
   - Or add `wasmer.exe` to a directory already in your PATH

4. Verify installation:
   ```powershell
   wasmer --version
   ```

### Step 2: Configure Secrets

You need to set two secrets in Wasmer:

1. **BOT_TOKEN**: Your Telegram bot token
   - Get this from @BotFather on Telegram

2. **CHAT_ID**: Your chat/group ID
   - Get this by messaging @userinfobot on Telegram

### Step 3: Run Deployment Script

Run the PowerShell deployment script:

```powershell
cd "C:\Users\ASUS TUF\Documents\project\hybrid hosting methode"
.\deploy-wasmer.ps1
```

The script will:
1. Authenticate with Wasmer using your token
2. Set the BOT_TOKEN and CHAT_ID secrets
3. Deploy the app from the bundle directory
4. Verify the deployment

### Step 4: Manual Deployment (Alternative)

If the script fails, you can deploy manually:

```powershell
# Authenticate
wasmer auth login --token wap_eb042df088fe4f1daaae8c8825cd8d959a932d60c03843a380f468a43fa55c27

# Set secrets
wasmer secrets set --app da_nQgIotrUb7zx --name BOT_TOKEN --value YOUR_BOT_TOKEN
wasmer secrets set --app da_nQgIotrUb7zx --name CHAT_ID --value YOUR_CHAT_ID

# Deploy
wasmer deploy --app da_nQgIotrUb7zx --path "C:\Users\ASUS TUF\Documents\project\hybrid hosting methode\replica\bundesliga-deploy\bundle" --force
```

## Verification

After deployment, verify the app is working:

```powershell
.\verify-deployment.ps1
```

Or test manually:

```powershell
# Test root endpoint
Invoke-WebRequest -Uri "https://bundesliga-2.wasmer.app/" -UseBasicParsing

# Test CSS endpoint
Invoke-WebRequest -Uri "https://bundesliga-2.wasmer.app/snipped.css" -UseBasicParsing

# Test socket.io endpoint
Invoke-WebRequest -Uri "https://bundesliga-2.wasmer.app/socket.io/" -UseBasicParsing
```

## Troubleshooting

### App returns 500 error
- Check that the app.yaml has the correct instaboot headers
- Verify secrets are properly configured
- Check Wasmer logs for errors

### Deployment fails
- Ensure Wasmer CLI is properly installed and in PATH
- Verify your token is valid
- Check your internet connection

### Socket.io not working
- Verify the socket.io client is correctly configured in the app
- Check that polling transport is enabled (already configured in app.js)

## App Details

- **App Name**: bundesliga-2
- **App ID**: da_nQgIotrUb7zx
- **Bundle Path**: replica/bundesliga-deploy/bundle
- **Region**: fr-roub1 (France)
- **Port**: 8080 (mapped to 5000 internally)

## Expected Behavior

After successful deployment:
- Root endpoint (GET /) returns HTML
- CSS endpoint (GET /snipped.css) returns CSS content
- Socket.io endpoint (GET /socket.io/) responds with socket.io headers
- Socket.io.js endpoint (GET /socket.io/socket.io.js) returns socket.io client library

## Next Steps

1. Update the BOT_TOKEN and CHAT_ID secrets with your actual values
2. Monitor the app logs for any errors
3. Test the Telegram bot functionality
4. Verify socket.io connections work correctly
