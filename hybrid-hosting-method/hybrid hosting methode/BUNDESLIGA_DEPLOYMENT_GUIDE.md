# Bundesliga Hybrid Hosting Deployment Guide
**Complete setup and maintenance guide for the Bundesliga hybrid hosting architecture**

## 🚀 Quick Start

Your deployed Bundesliga application is now live at:
- **Main Application:** https://bundesliga-hybrid.ceconlinero.workers.dev/
- **Static Assets:** https://bundesliga-static.pages.dev/
- **Dynamic Backend:** https://bundesliga-2.wasmer.app/

## 📋 Architecture Overview

```
User Request
    ↓
Cloudflare Worker (Hybrid Router)
    ↓
├─ Static Assets (CSS, JS, fonts, images) → Cloudflare Pages
└─ Dynamic Content (HTML, API, Socket.IO) → Wasmer Edge
```

## 🔧 Components

### 1. Cloudflare Pages (Static Assets)
- **Purpose:** Serve static files (CSS, JS, fonts, images)
- **URL:** https://bundesliga-static.pages.dev/
- **Features:** 
  - Fast CDN delivery
  - Caching headers
  - CORS configuration

### 2. Cloudflare Worker (Hybrid Router)
- **Purpose:** Route requests to appropriate backend
- **URL:** https://bundesliga-hybrid.ceconlinero.workers.dev/
- **Routing Logic:**
  - File extensions (`.css`, `.js`, `.svg`, etc.) → Cloudflare Pages
  - All other requests → Wasmer Edge

### 3. Wasmer App (Dynamic Backend)
- **Purpose:** Serve dynamic content and handle application logic
- **URL:** https://bundesliga-2.wasmer.app/
- **Features:**
  - Express.js backend
  - Socket.IO real-time communication
  - Telegram bot integration

## 📊 Monitoring

### Run the Monitoring Script
```powershell
# Navigate to the deployment directory
cd 'C:\Users\ASUS TUF\Documents\project\hybrid hosting methode'

# Run the monitoring script
.\monitoring.ps1
```

### Manual Testing
1. **Main Application:** https://bundesliga-hybrid.ceconlinero.workers.dev/
2. **Static Assets:** https://bundesliga-static.pages.dev/snipped.css
3. **Dynamic Backend:** https://bundesliga-2.wasmer.app/

## 🔍 Troubleshooting

### Common Issues

#### 1. 403 Forbidden Error
- **Issue:** Getting 403 when accessing the main URL
- **Cause:** The app requires a JavaScript-enabled cookie
- **Solution:** The cookie is automatically set when accessing through a browser
- **Testing:** Use `Cookie: js_enabled=true` header in your requests

#### 2. 500 Internal Server Error
- **Issue:** Transient 500 errors
- **Cause:** Usually a cold start or temporary edge server issue
- **Solution:** Retry the request - these errors are not reproducible
- **Monitoring:** Check Wasmer logs for persistent issues

#### 3. Static Assets Not Loading
- **Issue:** CSS or JS files not loading
- **Cause:** Routing or caching issues
- **Solution:** 
  1. Check Cloudflare Pages status
  2. Verify the asset exists in the Pages project
  3. Clear browser cache

### Debug Commands

#### Check Cloudflare Pages
```powershell
# Test a static asset
Invoke-WebRequest -Uri "https://bundesliga-static.pages.dev/snipped.css" -UseBasicParsing
```

#### Check Cloudflare Worker
```powershell
# Test hybrid routing
Invoke-WebRequest -Uri "https://bundesliga-hybrid.ceconlinero.workers.dev/" -UseBasicParsing
Invoke-WebRequest -Uri "https://bundesliga-hybrid.ceconlinero.workers.dev/snipped.css" -UseBasicParsing
```

#### Check Wasmer App
```powershell
# Test without cookie
Invoke-WebRequest -Uri "https://bundesliga-2.wasmer.app/" -UseBasicParsing

# Test with cookie
Invoke-WebRequest -Uri "https://bundesliga-2.wasmer.app/" -UseBasicParsing -Headers @{"Cookie" = "js_enabled=true"}
```

## 🔄 Maintenance

### Update Secrets
If you need to update the Telegram bot credentials:

```powershell
# Set the Wasmer token
$env:WASMER_TOKEN = [System.IO.File]::ReadAllText('C:\Users\ASUS TUF\AppData\Local\Temp\opencode\wasmer_full_token.txt').Trim()
$w='C:\Users\ASUS TUF\AppData\Local\Temp\opencode\wasmer-cli\amd64\bin\wasmer.exe'
$app='da_nQgIotrUb7zx'

# Update secrets
$w app secrets create --app $app BOT_TOKEN "new-token-here"
$w app secrets create --app $app CHAT_ID "new-chat-id-here"

# Redeploy
$w deploy --non-interactive --publish-package --bump --owner ceconlinero --app-name bundesliga-2 --dir "C:\Users\ASUS TUF\Documents\project\hybrid hosting methode\replica\bundesliga-deploy\bundle"
```

### Update Application Code
1. Make changes to the source code in `C:\Users\ASUS TUF\Documents\project\Bundesliga (2)`
2. Update the bundle: `cd replica/bundesliga-deploy && npm ci --omit=dev`
3. Redeploy to Wasmer using the command above

## 📈 Performance Optimization

### Caching Strategy
- **Static Assets:** Cloudflare Pages handles caching automatically
- **Dynamic Content:** Controlled by app headers
- **CDN:** Cloudflare global network

### Monitoring Best Practices
- Run monitoring script regularly
- Check response times
- Monitor error rates
- Track resource usage

## 🎯 Success Criteria

Your deployment is working correctly if:
- ✅ All monitoring tests pass
- ✅ Main URL loads properly in browser
- ✅ Static assets load correctly
- ✅ Socket.IO connection works
- ✅ Telegram bot integration is functional

## 📞 Support

For issues or questions:
1. Check the monitoring script output
2. Review troubleshooting section
3. Check individual component logs
4. Verify all URLs are accessible

---

**Last Updated:** December 23, 2026  
**Deployment Status:** Fully Operational