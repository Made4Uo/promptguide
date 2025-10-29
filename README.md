# Prompt Guide

A powerful Chrome MV3 extension that provides intelligent prompt enhancement, real-time session health monitoring, advanced hallucination detection, and comprehensive saved prompt management across all major AI chat platforms.

## Why we built this

- We use multiple LLMs (ChatGPT, Claude, Gemini, Perplexity, etc.), and each prefers different prompt structures and best practices. Prompt Guide applies provider‑aware templates so prompts are always optimized for the active platform.
- We don’t want to write long, structured prompts every time. The extension turns short, casual input into high‑quality, paste‑ready prompts with one click, and lets us reuse them via a saved prompt library.
- We wanted transparency when chatting with AI: clear token headroom, latency, error signals, and a simple hallucination‑risk readout to trust responses.

## 🌟 Key Features

### 🤖 Universal AI Platform Support

- **Real-time Health Monitoring**: Beautiful floating widget on ChatGPT, Claude, Gemini, Perplexity, Copilot, DeepSeek, Poe, You.com, Mistral, HuggingFace Chat, and Forefront
- **Smart Provider Detection**: Automatically identifies and optimizes for each platform
- **Cross-Platform Consistency**: Unified experience across all supported AI interfaces
- **Non-Intrusive Design**: Elegant, draggable widget that stays out of your way

### 🧠 Advanced Hallucination Detection

- **Multi-Layer Analysis**: Pattern recognition, self-consistency checks, and cross-provider verification
- **Intelligent Risk Scoring**: Real-time hallucination risk assessment with confidence indicators
- **Citation Verification**: Automatically flags unverifiable claims and missing sources
- **Content-Aware Detection**: Specialized algorithms for different content types (technical, creative, factual)
- **Visual Risk Indicators**: Color-coded warnings integrated seamlessly into the health widget

### 📊 Comprehensive Session Health Monitoring

- **Real-time Metrics**: Track latency, error rates, token usage, and conversation health
- **Beautiful Floating Widget**: Elegant, draggable interface that adapts to any AI platform
- **Smart Token Tracking**:
  - Per-provider context window limits (32K-200K tokens) with accurate usage tracking
  - Advanced tokenization with code detection and multilingual support
  - Warning thresholds at 70% and 90% with visual indicators
  - Real-time percentage display with remaining capacity calculations
- **Platform-Specific Optimization**: Tailored monitoring for each AI platform's unique characteristics
- **Health Status Visualization**: Color-coded status indicators (Healthy/Degraded/Unhealthy)
- **Session Analytics**: Message counts, provider detection, and conversation statistics

### ✨ Intelligent Prompt Enhancement

- **Automatic Restructuring**: Transforms casual prompts into professional, structured formats
- **Smart Type Detection**: Recognizes and optimizes for different prompt categories
- **Template Application**: Applies proven templates with role, task, context, and success criteria
- **Quality Analysis**: Real-time assessment with actionable improvement suggestions
- **Before/After Comparison**: See exactly how your prompts are enhanced for better results

### 💾 Advanced Saved Prompts Management

- **Local Storage**: All prompts saved securely on your device, never transmitted externally
- **Modern Dark Theme**: Eye-friendly interface matching the extension's design language
- **Smart Search**: Quickly find saved prompts with intelligent search functionality
- **One-Click Actions**: Copy, use, or delete prompts with streamlined controls
- **Export Capabilities**: Backup and share your prompt library

### � Session Summarization & Management

- **Intelligent Conversation Summaries**: Automatically condense lengthy conversations into key insights
- **Fresh Start Capability**: Create summaries and begin new sessions with clean context
- **History Management**: Access and review past conversation summaries (last 50 sessions)
- **Export & Analytics**: Download session data for personal analysis and record-keeping

### 🛡️ Multi-Provider AI Support

- **Chrome Built-in APIs**: Seamless integration with native Gemini Nano and summarization APIs
- **Universal Fallback**: Automatic switching between OpenAI, Anthropic Claude, and Google Gemini
- **Smart Detection**: Real-time availability checking and capability assessment
- **Graceful Degradation**: Always functional regardless of API availability or restrictions

## 🚀 Installation

### Quick Install from Source

1. **Download the Extension**

   ```bash
   git clone https://github.com/Made4Uo/promptguide.git
   cd promptguide
   ```

2. **Load in Chrome**

   - Open `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right)
   - Click "Load unpacked"
   - Select the `promptguide` directory

3. **Ready to Use!** The extension will automatically detect available AI platforms and begin monitoring.

## ⚙️ Configuration

### Chrome AI Integration

The extension automatically detects Chrome's built-in AI capabilities:

- ✅ **Available**: Automatically uses native Gemini Nano for optimal performance
- ⚠️ **Downloadable**: Prompts for model download when needed
- ❌ **Unavailable**: Seamlessly falls back to configured external providers

### API Provider Setup (Optional Fallbacks)

Configure backup providers in the Options page for enhanced reliability:

#### Google Generative AI

1. Get API key at [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add key in Options → Google API Key

#### Anthropic Claude

1. Get API key at [Anthropic Console](https://console.anthropic.com/)
2. Add key in Options → Anthropic API Key

#### OpenAI

1. Get API key at [OpenAI Platform](https://platform.openai.com/api-keys)
2. Add key in Options → OpenAI API Key

### Advanced Settings

**Hallucination Detection**:

- ✅ **Enable Detection**: Real-time analysis and risk assessment (recommended)
- **Self-Consistency**: Multiple generation passes for consistency verification
- **Cross-Provider**: Verify responses across different AI providers
- **Citation Requirements**: Enforce source citations in all responses

**Prompt Enhancement**:

- ✅ **Auto-Enhancement**: Improve prompt clarity and structure (recommended)
- **Quality Scoring**: Real-time assessment with improvement suggestions
- **Template Application**: Apply proven prompt engineering patterns

## 📋 Usage Guide

### Smart Prompt Enhancement

1. **Open Extension**: Click the Prompt Guide icon in your browser toolbar
2. **Enter Prompt**: Type or paste your prompt into the text area
3. **Auto-Enhancement**: Watch as the extension improves your prompt structure
4. **Quality Analysis**: See real-time quality scores and suggestions
5. **Generate**: Send enhanced prompts to any AI platform for better results

**Example Transformation**:

Original prompt:

```text
Imagine your Vinh Giang. How would you pitch this chrome extension
```

Enhanced prompt:

```text
Goal Develop a compelling sales pitch for a new Chrome extension, framed as if presented by Vinh Giang, leveraging his signature energetic and humorous style.  Return Format A script outlining the pitch, structured as follows:
  * **Opening Hook:** A short, attention-grabbing phrase or question.
  * **Problem/Pain Point:** Clearly articulate the problem the extension solves.
  * **Solution:** Introduce the Chrome extension as the solution.
  * **Key Features & Benefits:** Highlight 3-5 core features and their corresponding user benefits, emphasizing ease of use and value.
  * **Call to Action:**  A clear instruction on how to install or learn more.  Guardrails
  *   Maintain a tone consistent with Vinh Giang’s known style (energetic, slightly absurd, humorous). Avoid overly technical jargon.
  *   Do not invent specific features; the extension is hypothetical. Focus on demonstrating how Vinh Giang would *present* any extension. *   Keep the pitch under 200 words.
  *  Avoid making claims of guaranteed results or unrealistic promises.  Context The user wants a pitch for a Chrome extension presented in the style of Vinh Giang. The extension's specific functionality is unspecified; the prompt focuses on the presentation style.
```

### Real-Time Health Monitoring

The floating health widget automatically appears on supported AI platforms:

**Supported Platforms**:

- ChatGPT (chat.openai.com, chatgpt.com)
- Claude (claude.ai)
- Perplexity (perplexity.ai, labs.perplexity.ai)
- Google Gemini (gemini.google.com)
- Microsoft Copilot (copilot.microsoft.com, bing.com/chat)
- DeepSeek (chat.deepseek.com)
- Poe (poe.com)
- You.com (you.com)
- Mistral AI (chat.mistral.ai)
- HuggingFace Chat (huggingface.co/chat)
- Forefront (app.forefront.ai)

**Health Metrics**:

- 🟢 **Healthy (100%)**: Normal latency, low error rate, good confidence
- 🟡 **Degraded (70%)**: High latency or low confidence detected
- 🔴 **Unhealthy (30%)**: High error rate or serious issues

**Token Usage Tracking**:

- Shows percentage of context window used (0-100%)
- Per-provider limits:
  - Chrome Built-in: 32K tokens
  - Google Gemini: 32K tokens
  - Anthropic Claude: 200K tokens
  - OpenAI: 128K tokens
- 🟢 **Healthy (<70%)**: Normal usage
- 🟡 **Warning (70-90%)**: Approaching limit
- 🔴 **Critical (>90%)**: Near maximum capacity

**Hallucination Risk Assessment**:

- Shows risk percentage (0-100%)
- Updates when hallucination detection runs
- Color-coded: Green (low risk), Yellow (medium), Red (high)

**Session Statistics**:

- 💬 Total messages in conversation
- 🪙 Token usage with remaining capacity
- ⚡ Active provider detection

**Widget Controls**:

- Drag the header to reposition anywhere on screen
- Click the minimize button to collapse/expand
- Position automatically saves for future sessions
- Toggle visibility in Options → Display Settings

## 🏗️ Technical Architecture

### Modern Extension Design

```text
promptguide/
├── manifest.json              # Chrome MV3 configuration
├── service_worker.js          # Background service worker
├── popup.html/js/css          # Main extension interface
├── options.html/js/css        # Settings and configuration
├── saved_prompts.html/js/css  # Prompt library management
├── sidebar.html/js/css        # Health monitoring widget
├── content.js                 # Platform integration script
└── lib/                       # Core functionality modules
    ├── health.js              # Health monitoring system
    ├── hallucination.js       # Advanced detection algorithms
    ├── promptEnhancer.js      # Prompt optimization engine
    ├── tokenizer.js           # Advanced token counting
    ├── messageTracker.js      # Conversation tracking
    ├── providerManager.js     # Multi-provider abstraction
    ├── platformSelectors.js   # Platform-specific selectors
    ├── buttonInjector.js      # UI injection system
    └── providers/             # AI provider integrations
        ├── chromeBuiltin.js   # Native Chrome AI APIs
        ├── google.js          # Google Generative AI
        ├── anthropic.js       # Anthropic Claude
        └── openai.js          # OpenAI integration
```

### Robust System Features

**Provider Management**:

1. **Chrome Built-in First**: Always prioritizes native APIs for optimal performance
2. **Intelligent Fallback**: Seamless switching to configured providers when needed
3. **Error Recovery**: Graceful handling of API failures with user-friendly messages
4. **Capability Detection**: Real-time checking of API availability and status

**Advanced Token Management**:

- **Multi-Model Support**: Optimized counting for different AI architectures
- **Content-Aware Analysis**: Special handling for code blocks and multilingual text
- **Performance Caching**: Intelligent caching system for repeated content analysis
- **Real-Time Accuracy**: Live token counting with sub-second updates

**Security & Privacy**:

- **Local-First Design**: All sensitive data stored locally, never transmitted
- **Encrypted Storage**: API keys secured using Chrome's built-in encryption
- **Minimal Permissions**: Only requests necessary browser permissions
- **Zero Tracking**: No analytics, telemetry, or user profiling
- **Open Source**: Full transparency with publicly available code

## 🧪 Development & Testing

### Running Tests

```bash
npm install
npm test
```

**Comprehensive Test Coverage**:

- ✅ Provider capability detection and fallback mechanisms
- ✅ Hallucination detection algorithms and pattern recognition
- ✅ Token counting accuracy across different content types
- ✅ Platform selector reliability and error handling
- ✅ Message tracking and conversation analysis

### Development Setup

```bash
# Clone the repository
git clone https://github.com/MindSwaze/promptguide.git
cd promptguide

# Load in Chrome for development
# 1. Open chrome://extensions/
# 2. Enable Developer mode
# 3. Click "Load unpacked" and select the project folder
```

### Build System

The extension runs directly from source with no build step required. For production deployment:

```bash
# Create production build
./build.sh    # Linux/macOS
./build.bat   # Windows

# This creates a build/ directory with optimized files
```

## 🧩 Chrome Built‑in AI APIs used

This project uses Chrome’s on-device AI capabilities directly in the extension:

- Prompt API (Chrome Extensions)
  Implementation in `lib/providers/chromeBuiltin.js`: checks availability via `LanguageModel.availability()`, creates sessions with `LanguageModel.create()`, and generates responses using `session.prompt()` or streams via `session.promptStreaming()`.
- Summarizer API
  Implementation in `lib/providers/chromeBuiltin.js`: checks availability via `Summarizer.availability()`, creates instances with `Summarizer.create()`, and handles long text with chunking in `summarizeInChunks()`.

Provider selection and graceful fallback to cloud providers (Gemini Developer API, Anthropic, OpenAI) is orchestrated by `lib/providerManager.js`.

Requirements for built‑in AI availability and troubleshooting steps are documented in the “Chrome AI Integration” and “Troubleshooting” sections above.

## 📝 Submission checklist (Devpost)

- Built a Chrome Extension that uses Chrome built‑in AI APIs (Prompt API and Summarizer API). See “Chrome Built‑in AI APIs used” and `lib/providers/chromeBuiltin.js`.
- Public open‑source GitHub repository with an open‑source license
  MIT License included in `LICENSE`.
- Clear instructions for setup, usage, and testing
  See “Installation”, “Configuration”, “Usage Guide”, and “Development & Testing”.
- Text description explaining features, functionality, used APIs, and problem solved
  See “Key Features”, “Technical Architecture”, and “Chrome Built‑in AI APIs used”.
- Demonstration video (< 3 minutes) showing the extension functioning
  Add your video link here: [Demo Video – Replace with YouTube/Vimeo URL].
- Access for judging
  Load unpacked via `chrome://extensions/` or provide a Chrome Web Store link if published.
- English language for written/video materials

Tip: If you participated in 2024, ensure this is a new project and concept per the event rules.

## 🔧 Troubleshooting

### Chrome AI APIs Not Available

**Requirements for Chrome Built-in AI**:

- Chrome 138+ stable (Windows, macOS, Linux)
- Chromebook Plus or desktop with 22GB+ storage and 4GB+ VRAM
- Model downloads automatically on first use
- Only available in extensions, not web pages

**Verification Steps**:

1. Check `chrome://components/` for "Optimization Guide On Device Model"
2. Status should show "available" or "ready"
3. For Dev/Canary builds, enable experimental flags:
   - `chrome://flags/#optimization-guide-on-device-model`
   - `chrome://flags/#prompt-api-for-gemini-nano`

### Fallback Provider Issues

- **API Key Problems**: Verify keys are correct and have remaining quota
- **Network Issues**: Check internet connection and firewall settings
- **Rate Limiting**: Switch providers or wait for rate limit reset
- **Service Outages**: Check provider status pages for known issues

### Widget Not Appearing

- **Platform Support**: Ensure you're on a supported AI chat platform
- **Content Script Loading**: Check browser console for loading errors
- **Permission Issues**: Verify extension has access to the current site
- **Conflicting Extensions**: Temporarily disable other extensions to test

## 🤝 Contributing

We welcome contributions! Please:

1. **Fork the Repository**: Create your own copy to work with
2. **Follow Code Style**: Maintain consistency with existing patterns
3. **Add Tests**: Include tests for new features and bug fixes
4. **Update Documentation**: Keep README and comments current
5. **Submit Pull Requests**: Provide clear descriptions of changes

### Contribution Guidelines

- Use meaningful commit messages
- Test thoroughly on multiple platforms
- Ensure no breaking changes to existing functionality
- Follow security best practices for extension development

## 📄 License

MIT License - see [LICENSE](LICENSE) file for complete details.

## 🛡️ Privacy Policy

**Your Privacy is Our Priority**:

- ✅ **Local Storage Only**: All prompts, settings, and data stored on your device
- ✅ **No Data Collection**: Zero telemetry, analytics, or user tracking
- ✅ **Secure API Keys**: Encrypted storage using Chrome's security features
- ✅ **No External Servers**: Extension communicates only with chosen AI providers
- ✅ **Transparent Code**: Fully open source for complete transparency

## 📞 Support & Community

- **Issues & Bug Reports**: [GitHub Issues](https://github.com/Made4Uo/promptguide/issues)
- **Feature Requests**: Use GitHub Issues with the "enhancement" label
- **General Questions**: Check existing issues or create a new discussion
- **Security Concerns**: Email security issues privately to maintain user safety

---

**Prompt Guide** - Elevating AI conversations through intelligent prompt engineering, real-time health monitoring, and advanced hallucination detection. Built with privacy, performance, and user experience as core principles.
