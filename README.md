# HTTP Tracker V3

A powerful Chrome extension for monitoring, inspecting, and modifying HTTP network traffic. This is a Manifest V3 compatible version of the popular HTTP-TRACKER extension.

## Features

✨ **Network Monitoring**
- Monitor all HTTP/HTTPS requests across all tabs in a single window
- View request and response headers in detail
- Inspect cookies sent and received
- Capture and view request body data (form data, JSON, etc.)
- Real-time request/response pairing

🔍 **Filtering & Search**
- Filter requests by URL, domain, method, or type
- Find text within request/response details with highlighting
- Capture only specific URLs using patterns
- Exclude unwanted requests using patterns
- Compare requests between different sessions

🛡️ **Security & Privacy**
- Mask sensitive form fields (passwords, tokens, etc.)
- High security - no data transmitted outside browser
- All data stays local in your browser

⚙️ **Advanced Features**
- Add or modify request headers before sending
- Block specific requests to simulate 404 behavior
- Delete all cookies for a domain
- Pause and resume tracking
- Single instance window (always opens same popup)
- Keyboard shortcut: `Ctrl+Shift+1` (or `Cmd+Shift+1` on Mac)

## Installation

### From Source

1. Clone or download this repository
2. Generate icons (see below)
3. Open Chrome and go to `chrome://extensions/`
4. Enable "Developer mode" in the top right
5. Click "Load unpacked"
6. Select the extension directory

### Generating Icons

You have several options to generate the extension icons:

**Option 1: Using Python (if you have cairosvg installed)**
```bash
cd icons
pip install cairosvg pillow
python3 generate_icons.py
```

**Option 2: Using Browser**
```bash
# Open icons/generate_icons.html in your browser
# Click the download links for each icon size
# Save them in the icons/ folder
```

**Option 3: Manual Creation**
- Create PNG images in sizes: 16x16, 32x32, 48x48, 128x128
- Name them: icon16.png, icon32.png, icon48.png, icon128.png
- Place them in the `icons/` folder
- You can use any icon design tool or online icon generator

**Option 4: Use Placeholder Icons (temporary)**
```bash
cd icons
# Create simple colored squares as placeholders
convert -size 16x16 xc:"#667eea" icon16.png
convert -size 32x32 xc:"#667eea" icon32.png
convert -size 48x48 xc:"#667eea" icon48.png
convert -size 128x128 xc:"#667eea" icon128.png
```

## Usage

### Basic Usage

1. Click the extension icon or press `Ctrl+Shift+1` (or `Cmd+Shift+1` on Mac)
2. Browse the web - all network requests will be captured
3. Click on any request to view detailed information
4. Use the filter box to search for specific requests

### Configuring Settings

1. Click the ⚙️ settings icon in the extension popup
2. Configure:
   - **Capture Patterns**: Only capture URLs matching these patterns
   - **Exclude Patterns**: Exclude URLs matching these patterns
   - **Block Patterns**: Block requests matching these patterns
   - **Mask Patterns**: Mask form fields matching these patterns (e.g., "password", "token")
   - **Custom Headers**: Add or modify request headers

### Examples

**Capture only API calls:**
- Add capture pattern: `api|/v1/|/v2/`

**Exclude images and fonts:**
- Add exclude patterns: `\.(png|jpg|gif|woff|ttf)$`

**Block analytics:**
- Add block patterns: `google-analytics|facebook\.com/tr`

**Mask sensitive fields:**
- Add mask patterns: `password|passwd|ssn|credit`

**Add custom header to all requests:**
1. Go to Settings
2. Click "Add Custom Header"
3. Name: `X-Custom-Header`, Value: `MyValue`
4. Apply to: `All Requests`

## Keyboard Shortcuts

- `Ctrl+Shift+1` (or `Cmd+Shift+1` on Mac): Open HTTP Tracker

## Differences from Manifest V2

This extension uses Manifest V3, which has some key differences:

1. **Background Scripts**: Uses Service Workers instead of background pages
2. **Request Blocking**: Uses `declarativeNetRequest` API for blocking
3. **Better Performance**: More efficient resource usage
4. **Future-Proof**: Compatible with Chrome's latest security requirements

## Permissions

This extension requires the following permissions:

- `webRequest`: To monitor network traffic
- `storage`: To save settings and preferences
- `cookies`: To view and manage cookies
- `tabs`: To track requests across different tabs
- `declarativeNetRequest`: To block requests based on patterns
- `<all_urls>`: To monitor all network traffic

## Privacy

- **No data collection**: This extension does not collect or transmit any data
- **Local storage only**: All captured data stays in your browser
- **No external connections**: Extension doesn't connect to any external servers
- **Open source**: You can review all code to verify privacy claims

## Performance

- **Async monitoring**: Non-blocking network monitoring with near-zero delay
- **Efficient filtering**: Filter results in < 100ms even with 10K+ captured requests
- **Memory management**: Automatically limits stored requests (configurable: 100-50,000)

## Browser Compatibility

- Chrome 88+
- Microsoft Edge 88+
- Other Chromium-based browsers that support Manifest V3

## Development

### Project Structure

```
chrome-extensions/
├── manifest.json          # Extension manifest (V3)
├── background.js          # Service worker for background tasks
├── popup.html            # Main UI
├── popup.css             # Main UI styles
├── popup.js              # Main UI logic
├── options.html          # Settings page
├── options.css           # Settings page styles
├── options.js            # Settings page logic
├── icons/                # Extension icons
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   ├── icon128.png
│   ├── icon.svg          # Source SVG
│   └── generate_icons.*  # Icon generation scripts
└── README.md            # This file
```

### Building

No build process required - this is a pure JavaScript extension.

## Troubleshooting

**Extension not capturing requests:**
- Make sure tracking is not paused (check status in UI)
- Check that your exclude patterns aren't too broad
- Verify extension has necessary permissions

**Icons not showing:**
- Generate icons using one of the methods above
- Make sure icon files are in the `icons/` folder with correct names

**Settings not saving:**
- Check browser console for errors
- Ensure you have storage permission
- Try resetting to defaults

## Contributing

This is an open-source project. Contributions are welcome!

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use and modify as needed.

## Credits

Inspired by the original HTTP-TRACKER extension by Venu Madhav.
Rebuilt from scratch for Manifest V3 compatibility.

## Support

If you encounter issues or have suggestions:
- Check the troubleshooting section
- Review existing issues
- Create a new issue with details

## Changelog

### Version 3.0.0
- Initial Manifest V3 implementation
- Complete rewrite of network monitoring system
- New modern UI with improved UX
- Enhanced filtering and search capabilities
- Custom header modification
- Cookie management
- Request blocking with declarativeNetRequest
- Form data masking for security
- Configurable settings with persistence
- Keyboard shortcuts support

