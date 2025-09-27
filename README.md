# Prompt Guide

A Chrome MV3 extension that enhances prompts, tracks session health, detects likely hallucinations, and provides a summarizer button to start fresh sessions.

## Features

### 🤖 Multi-Provider Support

- **Chrome Built-in APIs First**: Uses `self.ai.languageModel` (Gemini Nano) and `self.ai.summarizer` when available
- **Fallback Providers**: Support for Google Generative AI (Gemini), Anthropic Claude, and OpenAI
- **Automatic Detection**: Checks API availability status ("readily", "downloadable", "unavailable")
- **Seamless Switching**: Automatic fallback routing when built-in APIs are unavailable
- **Extension-Only**: Chrome AI APIs only work in extensions, not web pages

### 🔍 Hallucination Detection

- **Self-Consistency Checks**: Generates response multiple times to verify consistency
- **Unverifiable Claims Detection**: Flags absolutes, superlatives, and unsourced statistics
- **Citation Requirements**: Optional mode to require sources and references
- **Cross-Provider Verification**: Optionally validates responses across multiple providers
- **Confidence Scoring**: Overall hallucination risk score with visual indicators

### 📊 Session Health Tracking

- **Real-time Monitoring**: Track latency, error rate, token usage, and confidence
- **Draggable Widget**: Beautiful circular meter UI on AI chat platforms
- **Works On**: ChatGPT, Claude, Perplexity, Gemini, Copilot, Poe, You.com, Mistral, and more
- **Health Indicators**: Visual status (healthy/degraded/unhealthy) with color-coded meters
- **Smart Token Tracking**: 
  - Per-provider context window limits (32K-200K tokens)
  - Warning thresholds at 70% and 90%
  - Real-time usage percentage with remaining capacity
  - Automatic health degradation when approaching limits
- **Repositionable**: Drag anywhere on screen, position persists across sessions
- **Live Updates**: Metrics update every 2 seconds with smooth animations
- **Hallucination Risk Meter**: Real-time visualization of hallucination detection results
- **Session Stats**: See messages, tokens, and active provider at a glance
- **Anonymous Metrics**: Locally stored, privacy-first analytics
- **Provider Metrics**: Per-provider performance tracking

### ✨ Intelligent Prompt Enhancement

- **Automatic Restructuring**: Transforms casual prompts into structured, professional formats
- **Type Detection**: Recognizes prompt types (roleplay, coding, analysis, creative writing, etc.)
- **Template Application**: Applies appropriate templates with clear sections (role, task, context, constraints, success criteria)
- **Quality Analysis**: Real-time prompt quality assessment with actionable suggestions
- **Smart Extraction**: Automatically identifies key elements (role, audience, constraints, output format)
- **Visible Enhancement**: Shows before/after comparison so you see exactly how your prompt was improved

### 📝 Session Summarization

- **Conversation Summaries**: Condense full conversation into key points
- **Fresh Start**: Create summary and begin new session with clean context
- **History Retention**: Access past summaries (last 50 sessions)
- **Export Metrics**: Download session data for analysis

## Installation

### From Source

1. **Clone or download this repository**

   ```bash
   git clone <repository-url>
   cd promptguide
   ```

2. **Create placeholder icons** (if not included)

   ```bash
   mkdir icons
   ```

   Add 16x16, 48x48, and 128x128 PNG icons to the `icons/` directory.

3. **Load extension in Chrome**
   - Open `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right)
   - Click "Load unpacked"
   - Select the `promptguide` directory

## Configuration

### 1. Check Chrome AI Availability

Open the extension options page to see if Chrome built-in AI APIs are available:

- ✓ **Available**: Extension will use built-in APIs by default
- ✗ **Not Available**: Configure API keys for fallback providers

### 2. Configure API Keys (if needed)

If Chrome built-in APIs are not available, add API keys for fallback providers:

**Google Generative AI**

1. Get API key at [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Paste key in Options → Google API Key

**Anthropic Claude**

1. Get API key at [Anthropic Console](https://console.anthropic.com/)
2. Paste key in Options → Anthropic API Key

**OpenAI**

1. Get API key at [OpenAI Platform](https://platform.openai.com/api-keys)
2. Paste key in Options → OpenAI API Key

### 3. Configure Detection Settings

**Hallucination Detection Options**:

- ✓ **Enable Hallucination Detection**: Basic claim verification (recommended)
- **Self-Consistency Check**: Generate response 3-5 times for consistency (uses more tokens)
- **Cross-Provider Verification**: Verify with alternative provider (requires multiple keys)
- **Require Citations**: Enforce citation requirements in responses

**Prompt Enhancement Options**:

- ✓ **Enhance Clarity**: Automatically improve vague prompts (recommended)
- **Require Citations**: Add citation instructions to prompts
- **Require Structure**: Add structure requirements to prompts

## Usage

### Basic Prompt Generation

1. Click the extension icon in the toolbar
2. Enter your prompt in the textarea
3. Configure options (hallucination detection, citations, etc.)
4. Click "Generate Response"
5. View enhanced prompt (if "Enhance Clarity" is checked)
6. View response with health metrics and hallucination warnings

**Example Enhancement:**

Original:
```
Imagine your Vinh Giang. How would you pitch this chrome extension
```

Enhanced (click 📝 Enhanced Prompt to see):
```
System: You are Vinh Giang. Follow instructions exactly. If uncertain, say "I need {missing_info}".

Task: Create a compelling pitch for this chrome extension

Context: This is a persuasive presentation meant to convince the audience of the value proposition

Output Format: A structured pitch with hook, problem, solution, benefits, and call-to-action

Success Criteria:
- Captures attention immediately
- Clearly articulates the problem and solution
- Uses concrete examples and evidence
- Maintains audience engagement throughout
- Ends with a clear call-to-action
```

### Quality Analysis

As you type, the extension analyzes prompt quality:

- **Green bar**: High quality prompt
- **Yellow bar**: Medium quality, see suggestions
- **Red bar**: Low quality, improvement needed

### Hallucination Warnings

When enabled, responses are analyzed for potential hallucinations:

- **Low severity** (blue): Minor issues, citations missing
- **Medium severity** (yellow): Unverifiable claims detected
- **High severity** (red): Inconsistent responses
- **Critical severity** (dark red): High hallucination risk

### Session Summarization

1. Have a conversation (multiple prompt/response exchanges)
2. Click "📝 Summarize & New Session"
3. View generated summary with conversation stats
4. Start fresh with new session context

### Health Monitoring Widget

A beautiful floating widget appears on AI chat platforms showing real-time metrics:

**Supported Platforms:**
- ChatGPT (chat.openai.com, chatgpt.com)
- Claude (claude.ai)
- Perplexity (perplexity.ai)
- Google Gemini (gemini.google.com)
- Microsoft Copilot (copilot.microsoft.com, bing.com/chat)
- Poe (poe.com)
- You.com (you.com)
- Mistral AI (chat.mistral.ai)
- HuggingFace Chat (huggingface.co/chat)
- Forefront (app.forefront.ai)

**Health Score Meter:**
- 🟢 **Healthy (100%)**: Normal latency, low error rate, good confidence
- 🟡 **Degraded (70%)**: High latency or low confidence detected
- 🔴 **Unhealthy (30%)**: High error rate or serious issues

**Token Usage Meter:**
- Shows percentage of context window used (0-100%)
- Per-provider limits:
  - Chrome Built-in: 32K tokens
  - Google Gemini: 32K tokens
  - Anthropic Claude: 200K tokens
  - OpenAI: 128K tokens
- 🟢 **Healthy (<70%)**: Normal usage
- 🟡 **Warning (70-90%)**: Approaching limit
- 🔴 **Critical (>90%)**: Near maximum capacity
- Displays: Used / Limit / Remaining tokens

**Hallucination Risk Meter:**
- Shows risk percentage (0-100%)
- Updates when hallucination detection runs
- Color-coded: Green (low risk), Yellow (medium), Red (high)

**Session Stats:**
- 💬 Total messages in conversation
- 🪙 Token usage
- ⚡ Active provider (Chrome AI, Google, Claude, OpenAI)

**Widget Controls:**
- Drag the header to reposition anywhere on screen
- Click the `−` button to collapse/expand
- Position saves automatically
- Toggle visibility in Options → Display Settings

## Architecture

### File Structure

```
promptguide/
├── manifest.json              # MV3 manifest configuration
├── service_worker.js          # Background service worker
├── popup.html/js              # Extension popup UI
├── options.html/js            # Settings page
├── content.js                 # Content script (minimal)
├── styles.css                 # Shared styles
├── lib/
│   ├── providerManager.js     # Provider abstraction layer
│   ├── health.js              # Health tracking system
│   ├── hallucination.js       # Hallucination detection
│   ├── promptEnhancer.js      # Prompt enhancement logic
│   ├── summarize.js           # Summarization system
│   └── providers/
│       ├── chromeBuiltin.js   # Chrome AI APIs
│       ├── google.js          # Google Generative AI
│       ├── anthropic.js       # Anthropic Claude
│       └── openai.js          # OpenAI
└── tests/
    ├── capability.spec.js     # Capability detection tests
    ├── hallucination.spec.js  # Hallucination detection tests
    └── fallback.spec.js       # Fallback routing tests
```

### Provider Priority

1. **Chrome Built-in**: Checked first via capability detection
2. **User Selection**: Manually selected provider in options
3. **First Available**: Auto-selects first configured fallback
4. **Error Handling**: Graceful degradation with clear error messages

### Security & Privacy

- **No Remote Code**: All code bundled in extension
- **Minimal Permissions**: Only `storage` and `activeTab`
- **No Host Permissions**: Extension doesn't inject code into pages
- **Secure Storage**: API keys stored in `chrome.storage.sync` (encrypted by Chrome)
- **No Logging**: API keys never logged or transmitted except to respective providers
- **Anonymous Metrics**: Health metrics contain no PII or prompt content

## Development

### Running Tests

Tests use a standard JavaScript testing framework. To run:

```bash
npm install
npm test
```

### Test Coverage

- ✓ Capability detection for all providers
- ✓ Fallback provider selection
- ✓ Hallucination detection algorithms
- ✓ Unverifiable claims identification
- ✓ Citation checking
- ✓ Self-consistency verification

### Building

No build step required. Extension runs directly from source.

### Debugging

1. Open `chrome://extensions/`
2. Find "Prompt Guide" extension
3. Click "Errors" to view console errors
4. Click "background page" to debug service worker
5. Right-click popup → Inspect to debug UI

## Troubleshooting

### Chrome Built-in APIs Not Detected

Chrome AI APIs availability:

- **Prompt API**: Available from Chrome 138+ stable for extensions (Windows, macOS, Linux)
- **Summarizer API**: Available from Chrome 138+ stable
- **Requirements**:
  - Chromebook Plus, or desktop with 22GB storage + 4GB VRAM
  - Model downloads automatically on first use
  - Extensions only (not available in regular web pages)
- **Verify Setup**:
  - Check `chrome://components/` for "Optimization Guide On Device Model"
  - Status should show "available" or "readily"
  - May require enabling experimental flags in Dev/Canary builds:
    - `chrome://flags/#optimization-guide-on-device-model`
    - `chrome://flags/#prompt-api-for-gemini-nano`

### Fallback Provider Not Working

- Verify API key is correct and has quota remaining
- Check browser console for API error messages
- Ensure internet connection is active
- Try switching to different provider in options

### High Latency Warnings

- Self-consistency checks multiply generation time by N (default 3)
- Cross-provider verification requires two API calls
- Reduce detection options or use faster models

### No Summarization Available

- Chrome Summarization API may not be available
- Fallback providers will be used automatically
- Check that at least one API key is configured

## Contributing

Contributions welcome! Please:

1. Follow existing code style
2. Add tests for new features
3. Update README for user-facing changes
4. Ensure all tests pass

## License

MIT License - see LICENSE file for details

## Privacy Policy

This extension:

- Stores API keys securely in Chrome sync storage
- Stores anonymous metrics locally (no PII)
- Makes API calls only to user-selected providers
- Does not transmit data to any other servers
- Does not track or profile users

## Support

For issues, questions, or feature requests, please open an issue in the repository.
