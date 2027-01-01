# Telegram Panel Button Fix

## Issue Identified
The frontend JavaScript in `replica/cf-pages/preferences/js/main.js` is using the wrong navigation approach. It's calling `?action=check&step=s01&sid=...` when it should be calling `?step=s01&sid=...`.

## Problem Analysis
1. The frontend's `__panelNavigate` function creates a URL like `?action=check&step=s01&sid=...`
2. The backend's `check` action doesn't update the step - it just returns the current state
3. The backend handles step fragments when the URL is `?step=s01&sid=...`

## Solution
Update the `__panelNavigate` function in `replica/cf-pages/preferences/js/main.js` to use the correct URL format.

## Fix Implementation

### Before (current code):
```javascript
w.__panelNavigate = function (slug) {
  location.href = withStepHash(apiUrl('check', { step: slug, sid: readSid() }));
};
```

### After (fixed code):
```javascript
w.__panelNavigate = function (slug) {
  var q = new URLSearchParams(location.search);
  q.set('step', slug);
  var sid = readSid();
  if (sid) { q.set('sid', sid); }
  var url = location.pathname + '?' + q.toString();
  location.href = withStepHash(url);
};
```

## Additional Considerations

1. **Session ID Handling**: Ensure the session ID is properly passed in the URL
2. **Fragment Loading**: The backend will load the appropriate fragment when the step is specified
3. **Polling Mechanism**: The frontend's polling will continue to monitor for state changes

## Verification Steps

1. Apply the fix to the main.js file
2. Test navigation between different steps
3. Verify that the session ID is consistently maintained
4. Check that the fragments load correctly

## Alternative Approach

If the issue persists, consider using the navigation approach from the backend template in `boot.php`:

```javascript
window.__panelNavigate = function(slug, extra) {
  var q = params();
  q.set('step', slug);
  var sid = readSid();
  if (sid) { q.set('sid', sid); }
  var u = location.pathname + '?' + q.toString();
  if (window.__panelWithStepHash) { u = window.__panelWithStepHash(u); }
  if (window.__panelAppendLocaleToUrl) { u = window.__panelAppendLocaleToUrl(u); }
  if (extra) { u += '&' + extra; }
  location.assign(u);
};
```

This approach is more consistent with the backend's expected behavior.