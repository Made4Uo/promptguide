# Supported AI Chat Platforms

The Prompt Guide health monitoring widget appears automatically on these platforms:

## ✅ Fully Supported

### ChatGPT / OpenAI

- https://chat.openai.com/*
- https://chatgpt.com/*

### Claude / Anthropic

- https://claude.ai/*

### Perplexity AI

- https://perplexity.ai/*
- https://www.perplexity.ai/*
- https://labs.perplexity.ai/*

### Google Gemini

- https://gemini.google.com/*
- https://bard.google.com/* (legacy)

### Microsoft Copilot

- https://copilot.microsoft.com/*
- https://www.bing.com/chat*

### Deepseek

- https://chat.deepseek.com/*

### Other Platforms

- **Poe**: https://poe.com/*
- **You.com**: https://you.com/*
- **Mistral AI**: https://chat.mistral.ai/*
- **HuggingFace Chat**: https://huggingface.co/chat*
- **Forefront**: https://app.forefront.ai/*

## 🎯 Why Only AI Platforms?

The health monitoring widget is specifically designed for AI chat interfaces because:

1. **Relevant Metrics**: Token usage, hallucination detection, and session health are most meaningful in AI conversations
2. **Non-Intrusive**: Appears only where users are actively using AI, not on every website
3. **Performance**: Reduces unnecessary overhead on regular browsing
4. **Privacy**: Minimizes data collection to AI-specific interactions

## ➕ Request New Platform

To request support for a new AI platform:

1. Open an issue in the repository
2. Include the platform URL pattern
3. Describe how the platform is used for AI conversations

## 🛠️ For Developers

To add a new platform, update `manifest.json`:

```json
"content_scripts": [
  {
    "matches": [
      "https://your-ai-platform.com/*"
    ],
    ...
  }
]
```

And update `web_accessible_resources` with the same pattern.

Add the selectors in [text](lib/platformSelectors.js)

Add the provider in detectProvider function at [text](lib/health.js)

Add the summary extraction in extractFullConversation function at [text](lib/buttonInjector.js)

Add the update in updateConversationStats function at [text](service_worker.js)

Add prompt spicific in dynamicPromptEnhancement function at [text](lib/providerManager.js)
