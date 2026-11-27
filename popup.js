// HTTP Tracker V3 - Popup Script
let allRequests = [];
let filteredRequests = [];
let selectedRequest = null;
let currentSettings = null;
let filterText = '';

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  
  // Eklenti açıldığında tracking'i otomatik başlat
  if (!currentSettings.isTracking) {
    await chrome.runtime.sendMessage({ action: 'toggleTracking' });
    currentSettings.isTracking = true;
  }
  
  await loadRequests();
  setupEventListeners();
  startAutoRefresh();
  
  // Status her zaman aktif göster (eklenti açıksa aktif)
  updateStatus();
});

// Sayfa kapatılırken tracking'i durdur
window.addEventListener('beforeunload', async () => {
  if (currentSettings.isTracking) {
    await chrome.runtime.sendMessage({ action: 'toggleTracking' });
  }
});

// Load settings from background
async function loadSettings() {
  const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
  currentSettings = response.settings;
}

// Load requests from background
async function loadRequests() {
  const response = await chrome.runtime.sendMessage({ action: 'getRequests' });
  allRequests = response.requests || [];
  applyFilter();
  renderRequests();
  updateStats();
}

// Setup event listeners
function setupEventListeners() {
  // Header buttons
  document.getElementById('clearBtn').addEventListener('click', clearAllRequests);
  document.getElementById('settingsBtn').addEventListener('click', openSettings);
  
  // Filter
  document.getElementById('filterInput').addEventListener('input', (e) => {
    filterText = e.target.value;
    applyFilter();
    renderRequests();
    updateStats();
  });
  
  // Find button
  document.getElementById('findBtn').addEventListener('click', openFindDialog);
  document.getElementById('closeFindBtn').addEventListener('click', closeFindDialog);
  document.getElementById('findTextInput').addEventListener('input', handleFindText);
  
  // Details panel
  const closeBtn = document.getElementById('closeDetailsBtn');
  const deleteBtn = document.getElementById('deleteRequestBtn');
  const deleteCookiesBtn = document.getElementById('deleteCookiesBtn');
  
  if (closeBtn) {
    closeBtn.addEventListener('click', closeDetailsPanel);
  }
  if (deleteBtn) {
    deleteBtn.addEventListener('click', deleteCurrentRequest);
  }
  if (deleteCookiesBtn) {
    deleteCookiesBtn.addEventListener('click', deleteCookiesForCurrentRequest);
  }
  
  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      switchTab(e.target.dataset.tab);
    });
  });
  
  // Close modal on outside click
  document.getElementById('findDialog').addEventListener('click', (e) => {
    if (e.target.id === 'findDialog') {
      closeFindDialog();
    }
  });
}

// Auto refresh every 500ms for real-time updates
function startAutoRefresh() {
  setInterval(() => {
    if (!document.hidden) {
      loadRequests();
    }
  }, 500); // Daha hızlı güncelleme (500ms)
}

// Update status - eklenti açıksa her zaman aktif
function updateStatus() {
  // Status her zaman aktif (eklenti açıksa)
  // HTML'de zaten sabit olarak gösteriliyor
}

// Clear all requests
async function clearAllRequests() {
  if (confirm('Clear all captured requests?')) {
    await chrome.runtime.sendMessage({ action: 'clearRequests' });
    allRequests = [];
    filteredRequests = [];
    selectedRequest = null;
    renderRequests();
    updateStats();
    closeDetailsPanel();
  }
}

// Open settings page
function openSettings() {
  chrome.runtime.openOptionsPage();
}

// Apply filter to requests
function applyFilter() {
  if (!filterText) {
    filteredRequests = [...allRequests];
    return;
  }
  
  const searchText = filterText.toLowerCase();
  filteredRequests = allRequests.filter(req => {
    return req.url.toLowerCase().includes(searchText) ||
           req.method.toLowerCase().includes(searchText) ||
           req.type.toLowerCase().includes(searchText) ||
           (req.initiator && req.initiator.toLowerCase().includes(searchText));
  });
}

// Render requests list
function renderRequests() {
  const listEl = document.getElementById('requestsList');
  
  if (filteredRequests.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <p>${allRequests.length > 0 ? 'No matching requests' : 'No requests captured yet'}</p>
        <small>${allRequests.length > 0 ? 'Try a different filter' : 'Browse the web to see network traffic'}</small>
      </div>
    `;
    return;
  }
  
  // Show most recent requests first
  const sortedRequests = [...filteredRequests].reverse();
  
  listEl.innerHTML = sortedRequests.map(req => {
    const domain = extractDomain(req.url);
    const statusClass = getStatusClass(req);
    const statusText = getStatusText(req);
    
    return `
      <div class="request-item ${selectedRequest?.id === req.id ? 'selected' : ''}" 
           data-request-id="${req.id}">
        <div class="request-method method-${req.method}">${req.method}</div>
        <div class="request-url" title="${escapeHtml(req.url)}">${escapeHtml(req.url)}</div>
        <div class="request-type">${req.type}</div>
        <div class="request-domain" title="${escapeHtml(domain)}">${escapeHtml(domain)}</div>
        <div class="request-status ${statusClass}">${statusText}</div>
      </div>
    `;
  }).join('');
  
  // Add click listeners
  listEl.querySelectorAll('.request-item').forEach(item => {
    item.addEventListener('click', () => {
      const requestId = item.dataset.requestId;
      selectRequest(requestId);
    });
  });
}

// Update stats
function updateStats() {
  document.getElementById('totalCount').textContent = allRequests.length;
  document.getElementById('filteredCount').textContent = filteredRequests.length;
}

// Select request and show details
function selectRequest(requestId) {
  selectedRequest = allRequests.find(r => r.id === requestId);
  if (!selectedRequest) return;
  
  renderRequests(); // Update selection
  showRequestDetails();
}

// Show request details panel
function showRequestDetails() {
  const panel = document.getElementById('detailsPanel');
  panel.classList.remove('hidden');
  
  switchTab('response');
  renderResponseTab();
  renderRequestTab();
  renderGeneralTab();
  renderCookiesTab();
  renderBodyTab();
}

// Close details panel
function closeDetailsPanel() {
  document.getElementById('detailsPanel').classList.add('hidden');
  selectedRequest = null;
  renderRequests();
}

// Switch tabs
function switchTab(tabName) {
  // Update buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  
  // Update panes
  document.querySelectorAll('.tab-pane').forEach(pane => {
    pane.classList.remove('active');
  });
  document.getElementById(`${tabName}Tab`).classList.add('active');
}

// Render General Tab
function renderGeneralTab() {
  const tab = document.getElementById('generalTab');
  const domain = extractDomain(selectedRequest.url);
  const duration = selectedRequest.completedTimeStamp 
    ? `${(selectedRequest.completedTimeStamp - selectedRequest.timeStamp).toFixed(2)} ms`
    : 'N/A';
  
  tab.innerHTML = `
    <div class="detail-section">
      <h4>General Information</h4>
      <div class="detail-row">
        <div class="detail-label">Request ID:</div>
        <div class="detail-value">${selectedRequest.id}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">URL:</div>
        <div class="detail-value">${escapeHtml(selectedRequest.url)}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Method:</div>
        <div class="detail-value">${selectedRequest.method}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Type:</div>
        <div class="detail-value">${selectedRequest.type}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Initiator:</div>
        <div class="detail-value">${escapeHtml(selectedRequest.initiator || 'N/A')}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Duration:</div>
        <div class="detail-value">${duration}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Timestamp:</div>
        <div class="detail-value">${new Date(selectedRequest.timeStamp).toLocaleString()}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Tab ID:</div>
        <div class="detail-value">${selectedRequest.tabId}</div>
      </div>
      ${selectedRequest.error ? `
      <div class="detail-row">
        <div class="detail-label">Error:</div>
        <div class="detail-value" style="color: #e74c3c;">${escapeHtml(selectedRequest.error)}</div>
      </div>
      ` : ''}
    </div>
  `;
}

// Render Request Tab
function renderRequestTab() {
  const tab = document.getElementById('requestTab');
  const headers = selectedRequest.requestHeaders || [];
  
  tab.innerHTML = `
    <div class="detail-section">
      <h4>Request Headers (${headers.length})</h4>
      ${headers.length > 0 ? headers.map(h => `
        <div class="detail-row">
          <div class="detail-label">${escapeHtml(h.name)}:</div>
          <div class="detail-value">${escapeHtml(h.value || '')}</div>
        </div>
      `).join('') : '<p style="color: #6b7280; font-size: 12px;">No headers captured</p>'}
    </div>
  `;
}

// Render Response Tab
function renderResponseTab() {
  const tab = document.getElementById('responseTab');
  const headers = selectedRequest.responseHeaders || [];
  const domain = extractDomain(selectedRequest.url);
  
  tab.innerHTML = `
    <div class="detail-section">
      <h4>Response Information</h4>
      <div class="detail-row">
        <div class="detail-label">Status Code:</div>
        <div class="detail-value">${selectedRequest.statusCode || 'Pending'} ${selectedRequest.statusLine || ''}</div>
      </div>
      <div class="detail-row">
        <div class="detail-label">Domain:</div>
        <div class="detail-value">${escapeHtml(domain)}</div>
      </div>
      <div class="detail-row" id="serverIpRow">
        <div class="detail-label">Server IP:</div>
        <div class="detail-value" id="serverIpValue">
          ${selectedRequest.ip ? escapeHtml(selectedRequest.ip) : 'Not available'}
        </div>
      </div>
      <div class="detail-row">
        <div class="detail-label">URL:</div>
        <div class="detail-value url-value">${escapeHtml(selectedRequest.url)}</div>
      </div>
    </div>
    
    <div class="detail-section">
      <h4>Response Headers (${headers.length})</h4>
      ${headers.length > 0 ? headers.map(h => `
        <div class="detail-row">
          <div class="detail-label">${escapeHtml(h.name)}:</div>
          <div class="detail-value">${escapeHtml(h.value || '')}</div>
        </div>
      `).join('') : '<p style="color: #6b7280; font-size: 12px;">No headers captured</p>'}
    </div>
  `;
  
  // Note: IP address is captured directly from Chrome WebRequest API
  // DNS lookup can return different IPs (especially for CDN sites)
  // so we only show the actual connection IP from background.js
}

// Render Cookies Tab
function renderCookiesTab() {
  const tab = document.getElementById('cookiesTab');
  const requestCookies = selectedRequest.requestCookies || [];
  const responseCookies = selectedRequest.responseCookies || [];
  
  tab.innerHTML = `
    <div class="detail-section">
      <h4>Request Cookies (${requestCookies.length})</h4>
      ${requestCookies.length > 0 ? requestCookies.map(c => `
        <div class="detail-row">
          <div class="detail-label">${escapeHtml(c.name)}:</div>
          <div class="detail-value">${escapeHtml(c.value)}</div>
        </div>
      `).join('') : '<p style="color: #6b7280; font-size: 12px;">No cookies sent</p>'}
    </div>
    
    <div class="detail-section">
      <h4>Response Cookies (${responseCookies.length})</h4>
      ${responseCookies.length > 0 ? responseCookies.map(c => `
        <div class="code-block">${escapeHtml(c)}</div>
      `).join('') : '<p style="color: #6b7280; font-size: 12px;">No cookies set</p>'}
    </div>
  `;
}

// Render Body Tab
function renderBodyTab() {
  const tab = document.getElementById('bodyTab');
  const body = selectedRequest.requestBody;
  
  if (!body) {
    tab.innerHTML = '<p style="color: #6b7280; font-size: 12px;">No request body</p>';
    return;
  }
  
  let bodyHtml = '';
  
  if (body.formData) {
    bodyHtml = `
      <div class="detail-section">
        <h4>Form Data</h4>
        ${Object.entries(body.formData).map(([key, values]) => `
          <div class="detail-row">
            <div class="detail-label">${escapeHtml(key)}:</div>
            <div class="detail-value">${escapeHtml(values.join(', '))}</div>
          </div>
        `).join('')}
      </div>
    `;
  } else if (body.raw) {
    const rawData = body.raw.map(r => {
      if (r.bytes) {
        try {
          const decoder = new TextDecoder('utf-8');
          return decoder.decode(new Uint8Array(r.bytes));
        } catch (e) {
          return '[Binary Data]';
        }
      }
      return '';
    }).join('');
    
    bodyHtml = `
      <div class="detail-section">
        <h4>Raw Data</h4>
        <div class="code-block">${escapeHtml(rawData)}</div>
      </div>
    `;
  }
  
  tab.innerHTML = bodyHtml;
}

// Delete current request
async function deleteCurrentRequest() {
  if (!selectedRequest) return;
  
  if (confirm('Delete this request?')) {
    await chrome.runtime.sendMessage({ 
      action: 'deleteRequest', 
      id: selectedRequest.id 
    });
    
    closeDetailsPanel();
    await loadRequests();
  }
}

// Delete cookies for current request domain
async function deleteCookiesForCurrentRequest() {
  if (!selectedRequest) return;
  
  const domain = extractDomain(selectedRequest.url);
  
  if (confirm(`Delete all cookies for domain: ${domain}?`)) {
    await chrome.runtime.sendMessage({ 
      action: 'deleteCookies', 
      domain: domain 
    });
    
    alert(`Cookies deleted for ${domain}`);
  }
}

// Open find dialog
function openFindDialog() {
  document.getElementById('findDialog').classList.remove('hidden');
  document.getElementById('findTextInput').focus();
}

// Close find dialog
function closeFindDialog() {
  document.getElementById('findDialog').classList.add('hidden');
  document.getElementById('findTextInput').value = '';
  document.getElementById('findResults').innerHTML = '';
}

// Handle find text
function handleFindText(e) {
  const searchText = e.target.value.toLowerCase();
  const resultsEl = document.getElementById('findResults');
  
  if (!searchText) {
    resultsEl.innerHTML = '';
    return;
  }
  
  const results = [];
  
  // Search through all requests
  allRequests.forEach(req => {
    const matches = [];
    
    // Search in URL
    if (req.url.toLowerCase().includes(searchText)) {
      matches.push(`URL: ${highlightText(req.url, searchText)}`);
    }
    
    // Search in headers
    if (req.requestHeaders) {
      req.requestHeaders.forEach(h => {
        if (h.name.toLowerCase().includes(searchText) || 
            h.value.toLowerCase().includes(searchText)) {
          matches.push(`Header: ${highlightText(h.name + ': ' + h.value, searchText)}`);
        }
      });
    }
    
    if (req.responseHeaders) {
      req.responseHeaders.forEach(h => {
        if (h.name.toLowerCase().includes(searchText) || 
            h.value.toLowerCase().includes(searchText)) {
          matches.push(`Response Header: ${highlightText(h.name + ': ' + h.value, searchText)}`);
        }
      });
    }
    
    if (matches.length > 0) {
      results.push({ request: req, matches });
    }
  });
  
  // Display results
  if (results.length === 0) {
    resultsEl.innerHTML = '<p style="color: #6b7280; font-size: 12px;">No matches found</p>';
    return;
  }
  
  resultsEl.innerHTML = results.map(r => `
    <div class="find-result-item" data-request-id="${r.request.id}">
      <div class="find-result-url">${escapeHtml(r.request.url)}</div>
      ${r.matches.slice(0, 3).map(m => `
        <div class="find-result-context">${m}</div>
      `).join('')}
      ${r.matches.length > 3 ? `<div class="find-result-context">... and ${r.matches.length - 3} more matches</div>` : ''}
    </div>
  `).join('');
  
  // Add click listeners
  resultsEl.querySelectorAll('.find-result-item').forEach(item => {
    item.addEventListener('click', () => {
      const requestId = item.dataset.requestId;
      selectRequest(requestId);
      closeFindDialog();
    });
  });
}

// Utility functions
function extractDomain(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname;
  } catch (e) {
    return 'N/A';
  }
}

function getStatusClass(request) {
  if (request.error) return 'status-error';
  if (!request.completed) return 'status-pending';
  
  const code = request.statusCode;
  if (!code) return 'status-pending';
  
  if (code >= 200 && code < 300) return 'status-2xx';
  if (code >= 300 && code < 400) return 'status-3xx';
  if (code >= 400 && code < 500) return 'status-4xx';
  if (code >= 500) return 'status-5xx';
  
  return 'status-pending';
}

function getStatusText(request) {
  if (request.error) return 'Error';
  if (!request.completed) return 'Pending';
  return request.statusCode ? String(request.statusCode) : 'Pending';
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function highlightText(text, search) {
  const regex = new RegExp(`(${escapeRegex(search)})`, 'gi');
  return escapeHtml(text).replace(regex, '<mark>$1</mark>');
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

