// HTTP Tracker V3 - Background Service Worker
// Storage for captured requests
let capturedRequests = [];
let settings = {
  isTracking: false, // Başlangıçta kapalı - sadece eklenti açıldığında aktif olacak
  captureFormData: true,
  capturePatterns: [],
  excludePatterns: [],
  blockPatterns: [],
  maskPatterns: [],
  customHeaders: [],
  maxRequests: 10000
};

// Load settings on startup
chrome.runtime.onInstalled.addListener(() => {
  loadSettings();
  console.log('HTTP Tracker V3 installed');
});

chrome.runtime.onStartup.addListener(() => {
  loadSettings();
});

// Load settings from storage
async function loadSettings() {
  const result = await chrome.storage.local.get(['settings']);
  if (result.settings) {
    settings = { ...settings, ...result.settings };
  }
}

// Save settings to storage
async function saveSettings() {
  await chrome.storage.local.set({ settings });
}

// Track tracker tab for single instance
let trackerTabId = null;

// Listen for messages from popup/options
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    switch (message.action) {
      case 'getRequests':
        sendResponse({ requests: capturedRequests });
        break;
      
      case 'clearRequests':
        capturedRequests = [];
        sendResponse({ success: true });
        break;
      
      case 'deleteRequest':
        capturedRequests = capturedRequests.filter(r => r.id !== message.id);
        sendResponse({ success: true });
        break;
      
      case 'getSettings':
        sendResponse({ settings });
        break;
      
      case 'updateSettings':
        settings = { ...settings, ...message.settings };
        await saveSettings();
        updateBlockingRules();
        sendResponse({ success: true });
        break;
      
      case 'toggleTracking':
        settings.isTracking = !settings.isTracking;
        await saveSettings();
        sendResponse({ isTracking: settings.isTracking });
        break;
      
      case 'deleteCookies':
        await deleteCookiesForDomain(message.domain);
        sendResponse({ success: true });
        break;
      
      case 'openTrackerTab':
        // Check if tracker tab already exists
        if (trackerTabId) {
          try {
            const tab = await chrome.tabs.get(trackerTabId);
            // Tab exists, activate it
            await chrome.tabs.update(trackerTabId, { active: true });
            await chrome.windows.update(tab.windowId, { focused: true });
            sendResponse({ success: true, existed: true });
            break;
          } catch (e) {
            // Tab doesn't exist anymore
            trackerTabId = null;
          }
        }
        
        // Create new tab
        const tab = await chrome.tabs.create({
          url: chrome.runtime.getURL('tab.html'),
          active: true
        });
        
        trackerTabId = tab.id;
        sendResponse({ success: true, existed: false });
        break;
      
      default:
        sendResponse({ error: 'Unknown action' });
    }
  })();
  return true; // Keep message channel open for async response
});

// Check if URL matches patterns
function matchesPatterns(url, patterns) {
  if (!patterns || patterns.length === 0) return false;
  return patterns.some(pattern => {
    try {
      const regex = new RegExp(pattern, 'i');
      return regex.test(url);
    } catch (e) {
      return url.toLowerCase().includes(pattern.toLowerCase());
    }
  });
}

// Check if URL should be captured
function shouldCaptureRequest(url) {
  if (!settings.isTracking) return false;
  
  // If exclude patterns match, don't capture
  if (matchesPatterns(url, settings.excludePatterns)) {
    return false;
  }
  
  // If capture patterns exist, only capture if matches
  if (settings.capturePatterns && settings.capturePatterns.length > 0) {
    return matchesPatterns(url, settings.capturePatterns);
  }
  
  return true;
}

// WebRequest API listeners for capturing network traffic
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!shouldCaptureRequest(details.url)) return;
    
    const request = {
      id: details.requestId,
      url: details.url,
      method: details.method,
      type: details.type,
      tabId: details.tabId,
      timeStamp: details.timeStamp,
      initiator: details.initiator || details.documentUrl,
      requestBody: settings.captureFormData ? details.requestBody : null,
      requestHeaders: null,
      responseHeaders: null,
      statusCode: null,
      statusLine: null,
      requestCookies: [],
      responseCookies: [],
      ip: null,
      completed: false
    };
    
    // Mask sensitive form data
    if (request.requestBody && settings.maskPatterns.length > 0) {
      request.requestBody = maskFormData(request.requestBody);
    }
    
    capturedRequests.push(request);
    
    // Limit stored requests
    if (capturedRequests.length > settings.maxRequests) {
      capturedRequests = capturedRequests.slice(-settings.maxRequests);
    }
  },
  { urls: ["<all_urls>"] },
  ["requestBody"]
);

chrome.webRequest.onBeforeSendHeaders.addListener(
  async (details) => {
    const request = capturedRequests.find(r => r.id === details.requestId);
    if (request) {
      request.requestHeaders = details.requestHeaders;
      
      // Get cookies for this request
      try {
        const url = new URL(details.url);
        const cookies = await chrome.cookies.getAll({ 
          domain: url.hostname 
        });
        request.requestCookies = cookies;
      } catch (e) {
        console.error('Error getting cookies:', e);
      }
    }
    
    // Apply custom headers
    let headers = details.requestHeaders || [];
    if (settings.customHeaders && settings.customHeaders.length > 0) {
      for (const customHeader of settings.customHeaders) {
        if (customHeader.enabled && shouldApplyHeader(details.url, customHeader)) {
          // Remove existing header if present
          headers = headers.filter(h => h.name.toLowerCase() !== customHeader.name.toLowerCase());
          // Add custom header
          headers.push({ name: customHeader.name, value: customHeader.value });
        }
      }
    }
    
    return { requestHeaders: headers };
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders", "extraHeaders"]
);

chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    const request = capturedRequests.find(r => r.id === details.requestId);
    if (request) {
      request.responseHeaders = details.responseHeaders;
      request.statusCode = details.statusCode;
      request.statusLine = details.statusLine;
      
      // Capture IP address if available
      if (details.ip) {
        request.ip = details.ip;
      }
      
      // Extract response cookies
      const setCookieHeaders = details.responseHeaders?.filter(
        h => h.name.toLowerCase() === 'set-cookie'
      ) || [];
      request.responseCookies = setCookieHeaders.map(h => h.value);
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders", "extraHeaders"]
);

// Capture IP address more reliably from onResponseStarted
chrome.webRequest.onResponseStarted.addListener(
  (details) => {
    const request = capturedRequests.find(r => r.id === details.requestId);
    if (request && details.ip) {
      request.ip = details.ip;
    }
  },
  { urls: ["<all_urls>"] }
);

chrome.webRequest.onCompleted.addListener(
  (details) => {
    const request = capturedRequests.find(r => r.id === details.requestId);
    if (request) {
      request.completed = true;
      request.completedTimeStamp = details.timeStamp;
    }
  },
  { urls: ["<all_urls>"] }
);

chrome.webRequest.onErrorOccurred.addListener(
  (details) => {
    const request = capturedRequests.find(r => r.id === details.requestId);
    if (request) {
      request.error = details.error;
      request.completed = true;
    }
  },
  { urls: ["<all_urls>"] }
);

// Check if custom header should be applied to URL
function shouldApplyHeader(url, headerConfig) {
  if (headerConfig.applyTo === 'all') return true;
  if (headerConfig.applyTo === 'domain' && headerConfig.domain) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.includes(headerConfig.domain);
    } catch (e) {
      return false;
    }
  }
  if (headerConfig.applyTo === 'url' && headerConfig.targetUrl) {
    return url === headerConfig.targetUrl;
  }
  return false;
}

// Mask sensitive form data
function maskFormData(requestBody) {
  if (!requestBody) return requestBody;
  
  const masked = JSON.parse(JSON.stringify(requestBody));
  
  if (masked.formData) {
    for (const key in masked.formData) {
      if (matchesPatterns(key, settings.maskPatterns)) {
        masked.formData[key] = masked.formData[key].map(() => '***MASKED***');
      }
    }
  }
  
  return masked;
}

// Update blocking rules using declarativeNetRequest
async function updateBlockingRules() {
  if (!settings.blockPatterns || settings.blockPatterns.length === 0) {
    // Remove all rules
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleIds = existingRules.map(rule => rule.id);
    if (ruleIds.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: ruleIds
      });
    }
    return;
  }
  
  // Create blocking rules
  const rules = settings.blockPatterns.map((pattern, index) => ({
    id: index + 1,
    priority: 1,
    action: { type: 'block' },
    condition: {
      urlFilter: pattern,
      resourceTypes: ['main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 
                     'font', 'object', 'xmlhttprequest', 'ping', 'csp_report', 
                     'media', 'websocket', 'other']
    }
  }));
  
  try {
    // Remove old rules and add new ones
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleIds = existingRules.map(rule => rule.id);
    
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIds,
      addRules: rules
    });
  } catch (e) {
    console.error('Error updating blocking rules:', e);
  }
}

// Delete cookies for domain
async function deleteCookiesForDomain(domain) {
  try {
    const cookies = await chrome.cookies.getAll({ domain });
    for (const cookie of cookies) {
      const protocol = cookie.secure ? 'https:' : 'http:';
      const url = `${protocol}//${cookie.domain}${cookie.path}`;
      await chrome.cookies.remove({ url, name: cookie.name });
    }
    return true;
  } catch (e) {
    console.error('Error deleting cookies:', e);
    return false;
  }
}

// Keep service worker alive
chrome.runtime.onConnect.addListener((port) => {
  console.log('Port connected:', port.name);
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (tabId === trackerTabId) {
    trackerTabId = null;
    // Tab kapandığında tracking'i kapat
    if (settings.isTracking) {
      settings.isTracking = false;
      await saveSettings();
      console.log('Tracker tab closed - tracking stopped');
    }
  }
});

// Function to open tracker tab
async function openTrackerTab() {
  // Check if tracker tab already exists
  if (trackerTabId) {
    try {
      const tab = await chrome.tabs.get(trackerTabId);
      // Tab exists, activate it
      await chrome.tabs.update(trackerTabId, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      return;
    } catch (e) {
      // Tab doesn't exist anymore
      trackerTabId = null;
    }
  }
  
  // Create new tab
  const tab = await chrome.tabs.create({
    url: chrome.runtime.getURL('tab.html'),
    active: true
  });
  
  trackerTabId = tab.id;
}

// Handle extension icon click - open in full screen tab
chrome.action.onClicked.addListener(() => {
  openTrackerTab();
});

// Handle keyboard shortcut
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open-tracker') {
    openTrackerTab();
  }
});

