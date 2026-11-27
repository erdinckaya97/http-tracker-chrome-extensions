// HTTP Tracker V3 - Options/Settings Script
let currentSettings = null;

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  renderSettings();
  setupEventListeners();
});

// Load settings from background
async function loadSettings() {
  const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
  currentSettings = response.settings || getDefaultSettings();
}

// Get default settings
function getDefaultSettings() {
  return {
    isTracking: true,
    captureFormData: true,
    capturePatterns: [],
    excludePatterns: [],
    blockPatterns: [],
    maskPatterns: ['password', 'passwd', 'pwd', 'secret', 'token', 'ssn', 'credit'],
    customHeaders: [],
    maxRequests: 10000
  };
}

// Setup event listeners
function setupEventListeners() {
  document.getElementById('saveBtn').addEventListener('click', saveSettings);
  document.getElementById('resetBtn').addEventListener('click', resetSettings);
  
  document.getElementById('addCapturePattern').addEventListener('click', () => {
    addPattern('capture');
  });
  
  document.getElementById('addExcludePattern').addEventListener('click', () => {
    addPattern('exclude');
  });
  
  document.getElementById('addBlockPattern').addEventListener('click', () => {
    addPattern('block');
  });
  
  document.getElementById('addMaskPattern').addEventListener('click', () => {
    addPattern('mask');
  });
  
  document.getElementById('addCustomHeader').addEventListener('click', addCustomHeader);
}

// Render settings
function renderSettings() {
  // General settings
  document.getElementById('captureFormData').checked = currentSettings.captureFormData;
  document.getElementById('maxRequests').value = currentSettings.maxRequests;
  
  // Patterns
  renderPatterns('capture', currentSettings.capturePatterns);
  renderPatterns('exclude', currentSettings.excludePatterns);
  renderPatterns('block', currentSettings.blockPatterns);
  renderPatterns('mask', currentSettings.maskPatterns);
  
  // Custom headers
  renderCustomHeaders();
}

// Render patterns
function renderPatterns(type, patterns) {
  const container = document.getElementById(`${type}Patterns`);
  
  if (patterns.length === 0) {
    container.innerHTML = '<div class="empty-pattern">No patterns configured</div>';
    return;
  }
  
  container.innerHTML = patterns.map((pattern, index) => `
    <div class="pattern-item" data-type="${type}" data-index="${index}">
      <input type="text" value="${escapeHtml(pattern)}" placeholder="Enter pattern or regex">
      <button class="btn-remove" onclick="removePattern('${type}', ${index})">Remove</button>
    </div>
  `).join('');
  
  // Add input listeners
  container.querySelectorAll('input').forEach((input, index) => {
    input.addEventListener('input', (e) => {
      updatePattern(type, index, e.target.value);
    });
  });
}

// Add pattern
function addPattern(type) {
  const patterns = currentSettings[`${type}Patterns`];
  patterns.push('');
  renderPatterns(type, patterns);
}

// Update pattern
function updatePattern(type, index, value) {
  currentSettings[`${type}Patterns`][index] = value;
}

// Remove pattern
window.removePattern = function(type, index) {
  currentSettings[`${type}Patterns`].splice(index, 1);
  renderPatterns(type, currentSettings[`${type}Patterns`]);
};

// Render custom headers
function renderCustomHeaders() {
  const container = document.getElementById('customHeaders');
  const headers = currentSettings.customHeaders || [];
  
  if (headers.length === 0) {
    container.innerHTML = '<div class="empty-pattern">No custom headers configured</div>';
    return;
  }
  
  container.innerHTML = headers.map((header, index) => `
    <div class="header-item" data-index="${index}">
      <input type="checkbox" ${header.enabled ? 'checked' : ''} onchange="toggleHeader(${index})">
      <input type="text" value="${escapeHtml(header.name)}" placeholder="Header Name" onchange="updateHeaderName(${index}, this.value)">
      <input type="text" value="${escapeHtml(header.value)}" placeholder="Header Value" onchange="updateHeaderValue(${index}, this.value)">
      <select onchange="updateHeaderApplyTo(${index}, this.value)">
        <option value="all" ${header.applyTo === 'all' ? 'selected' : ''}>All Requests</option>
        <option value="domain" ${header.applyTo === 'domain' ? 'selected' : ''}>Specific Domain</option>
        <option value="url" ${header.applyTo === 'url' ? 'selected' : ''}>Specific URL</option>
      </select>
      <input type="text" value="${escapeHtml(header.domain || header.targetUrl || '')}" 
             placeholder="${header.applyTo === 'domain' ? 'example.com' : 'https://...'}" 
             onchange="updateHeaderTarget(${index}, this.value)"
             ${header.applyTo === 'all' ? 'disabled' : ''}>
      <button class="btn-remove" onclick="removeHeader(${index})">Remove</button>
    </div>
  `).join('');
}

// Add custom header
function addCustomHeader() {
  if (!currentSettings.customHeaders) {
    currentSettings.customHeaders = [];
  }
  
  currentSettings.customHeaders.push({
    enabled: true,
    name: '',
    value: '',
    applyTo: 'all',
    domain: '',
    targetUrl: ''
  });
  
  renderCustomHeaders();
}

// Toggle header
window.toggleHeader = function(index) {
  currentSettings.customHeaders[index].enabled = !currentSettings.customHeaders[index].enabled;
};

// Update header name
window.updateHeaderName = function(index, value) {
  currentSettings.customHeaders[index].name = value;
};

// Update header value
window.updateHeaderValue = function(index, value) {
  currentSettings.customHeaders[index].value = value;
};

// Update header applyTo
window.updateHeaderApplyTo = function(index, value) {
  currentSettings.customHeaders[index].applyTo = value;
  renderCustomHeaders();
};

// Update header target
window.updateHeaderTarget = function(index, value) {
  const header = currentSettings.customHeaders[index];
  if (header.applyTo === 'domain') {
    header.domain = value;
    header.targetUrl = '';
  } else if (header.applyTo === 'url') {
    header.targetUrl = value;
    header.domain = '';
  }
};

// Remove header
window.removeHeader = function(index) {
  currentSettings.customHeaders.splice(index, 1);
  renderCustomHeaders();
};

// Save settings
async function saveSettings() {
  // Get general settings
  currentSettings.captureFormData = document.getElementById('captureFormData').checked;
  currentSettings.maxRequests = parseInt(document.getElementById('maxRequests').value) || 10000;
  
  // Validate maxRequests
  if (currentSettings.maxRequests < 100) {
    currentSettings.maxRequests = 100;
  } else if (currentSettings.maxRequests > 50000) {
    currentSettings.maxRequests = 50000;
  }
  
  // Filter out empty patterns
  currentSettings.capturePatterns = currentSettings.capturePatterns.filter(p => p.trim());
  currentSettings.excludePatterns = currentSettings.excludePatterns.filter(p => p.trim());
  currentSettings.blockPatterns = currentSettings.blockPatterns.filter(p => p.trim());
  currentSettings.maskPatterns = currentSettings.maskPatterns.filter(p => p.trim());
  
  // Filter out invalid custom headers
  if (currentSettings.customHeaders) {
    currentSettings.customHeaders = currentSettings.customHeaders.filter(h => h.name && h.value);
  }
  
  try {
    await chrome.runtime.sendMessage({ 
      action: 'updateSettings', 
      settings: currentSettings 
    });
    
    showStatus('Settings saved successfully!', 'success');
    
    // Reload settings to get latest state
    setTimeout(async () => {
      await loadSettings();
      renderSettings();
    }, 500);
  } catch (error) {
    showStatus('Error saving settings: ' + error.message, 'error');
  }
}

// Reset settings
async function resetSettings() {
  if (confirm('Reset all settings to defaults? This cannot be undone.')) {
    currentSettings = getDefaultSettings();
    renderSettings();
    await saveSettings();
  }
}

// Show status message
function showStatus(message, type = 'success') {
  const statusEl = document.getElementById('statusMessage');
  statusEl.textContent = message;
  statusEl.className = `status-message ${type} show`;
  
  setTimeout(() => {
    statusEl.classList.remove('show');
  }, 3000);
}

// Utility function
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

