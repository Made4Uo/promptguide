import { getPlatformConfig } from "./platformSelectors.js";

export class MessageTracker {
  constructor() {
    this.platformConfig = getPlatformConfig();
    this.trackedMessages = new Set();
    this.observer = null;
    this.messageCount = 0;
    this.estimatedTokens = 0;
    this.detectedModel = null;
    this.pageSessionId = `page_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    this.lastUrl = window.location.href;
  }

  start() {
    if (!this.platformConfig) {
      return;
    }

    this.detectModel();
    this.setupObserver();
    this.setupModelObserver();
    this.setupUrlChangeDetection();

    // Wait for Angular/React to render DOM, then retry a few times
    this.retryTrackExisting(0);
  }

  setupUrlChangeDetection() {
    // Check for URL changes that might indicate a new conversation
    setInterval(() => {
      const currentUrl = window.location.href;
      if (currentUrl !== this.lastUrl) {
        // Check if this is a significant navigation (new chat)
        if (this.isNewConversation(this.lastUrl, currentUrl)) {
          this.resetStats();
        }
        this.lastUrl = currentUrl;
      }
    }, 1000);
  }

  isNewConversation(oldUrl, newUrl) {
    const hostname = window.location.hostname;
    
    // Platform-specific checks for new conversations
    if (hostname.includes("chatgpt.com") || hostname.includes("chat.openai.com")) {
      // New conversation if chat ID changes
      const oldChatId = oldUrl.match(/\/c\/([^\/\?]+)/)?.[1];
      const newChatId = newUrl.match(/\/c\/([^\/\?]+)/)?.[1];
      return oldChatId !== newChatId;
    }
    
    if (hostname.includes("claude.ai")) {
      // New conversation if conversation ID changes
      const oldConvId = oldUrl.match(/\/chat\/([^\/\?]+)/)?.[1];
      const newConvId = newUrl.match(/\/chat\/([^\/\?]+)/)?.[1];
      return oldConvId !== newConvId;
    }
    
    // For other platforms, consider it new if the path changes significantly
    const oldPath = new URL(oldUrl).pathname;
    const newPath = new URL(newUrl).pathname;
    return oldPath !== newPath;
  }

  resetStats() {
    console.log("Resetting stats for new conversation");
    this.trackedMessages.clear();
    this.messageCount = 0;
    this.estimatedTokens = 0;
    this.pageSessionId = `page_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    this.sendTrackingUpdate();
  }

  retryTrackExisting(attempt) {
    const maxAttempts = 5;
    const delays = [1000, 2000, 3000, 5000, 10000]; // Progressive delays

    setTimeout(() => {
      const foundCount = this.trackExistingMessages();

      if (foundCount === 0 && attempt < maxAttempts - 1) {
        this.retryTrackExisting(attempt + 1);
      } else if (foundCount > 0) {
        console.log(
          `Prompt Guide: Successfully found ${foundCount} messages, stopping retries`
        );
      } else {
        console.log(`Prompt Guide: Max attempts reached, giving up`);
      }
    }, delays[attempt]);
  }

  setupObserver() {
    const messageSelectors = this.getMessageSelectors();
    if (!messageSelectors) return;

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              this.checkForNewMessages(node);
            }
          });
        }
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  getMessageSelectors() {
    const hostname = window.location.hostname;

    const selectors = {
      "chat.openai.com": "[data-message-author-role]",
      "chatgpt.com": "[data-message-author-role]",
      "claude.ai": "[data-test-render-count]",
      "gemini.google.com": ".response-content, .query-text",
      "perplexity.ai": "h1.group/query, div[id^='markdown-content']",
      "www.perplexity.ai": ".prose",
      "copilot.microsoft.com":
        "[data-content='user-message'], [data-content='ai-message']",
      "poe.com": ".Message",
    };

    return selectors[hostname];
  }

  checkForNewMessages(node) {
    const selector = this.getMessageSelectors();
    if (!selector) return;

    let messages = [];

    // Check if the node itself matches
    try {
      if (node.matches?.(selector)) {
        messages = [node];
      }
    } catch (e) {
      // matches() failed, node might not support it
    }

    // Also check children
    if (messages.length === 0 && node.querySelectorAll) {
      messages = Array.from(node.querySelectorAll(selector));
    }

    messages.forEach((msg) => {
      const messageId = this.getMessageId(msg);
      if (!this.trackedMessages.has(messageId)) {
        this.trackedMessages.add(messageId);
        this.processNewMessage(msg);
      }
    });
  }

  trackExistingMessages() {
    const selector = this.getMessageSelectors();
    if (!selector) {
      return;
    }

    const messages = document.querySelectorAll(selector);

    // Debug: try to find common message containers
    if (messages.length === 0) {
      // Try to find the main chat container first
      const chatContainers = [
        "chat-window",
        "chat-window-content",
        "infinite-scroller",
        '[role="main"]',
        ".conversation-container",
        "main",
      ];

      let mainContainer = null;
      for (const selector of chatContainers) {
        const found = document.querySelector(selector);
        if (found) {
          mainContainer = found;
          break;
        }
      }

      // Now look for message elements
      const alternatives = [
        "model-thoughts",
        "message-content",
        "model-response",
        "user-query",
        "user-query-content",
        '[data-test-id*="conversation"]',
        '[data-test-id*="message"]',
        "message-container",
        ".mat-mdc-card",
        ".conversation-turn",
        '[class*="message"]:not(.cdk-describedby-message-container)',
        '[class*="conversation"]',
        '[class*="response"]',
        '[class*="query"]',
        '[class*="turn"]',
      ];

      alternatives.forEach((alt) => {
        const found = document.querySelectorAll(alt);

        if (found.length > 0) {
          const relevantElements = Array.from(found).filter((el) => {
            const text = el.textContent?.trim() || "";
            const hasText = text.length > 10;
            const notCdk = !el.classList.contains(
              "cdk-describedby-message-container"
            );
            return hasText && notCdk;
          });

          if (relevantElements.length > 0) {
            console.log(
              `Prompt Guide: ✓ Found ${relevantElements.length} relevant elements with selector: ${alt}`
            );
            console.log("Sample element:", relevantElements[0]);
            console.log("Element classes:", relevantElements[0].className);
            console.log(
              "Sample text:",
              relevantElements[0].textContent?.substring(0, 100)
            );
          }
        }
      });
    }

    // Process each message for tracking
    const messagesToTrack = [];
    messages.forEach((msg) => {
      const messageId = this.getMessageId(msg);
      this.trackedMessages.add(messageId);

      const text = msg.textContent || "";
      const tokens = this.estimateTokens(text);
      const isUserMessage = this.isUserMessage(msg);
      const latency = isUserMessage ? 0 : this.estimateResponseLatency();

      messagesToTrack.push({
        timestamp:
          Date.now() - (messages.length - messagesToTrack.length) * 1000, // Spread timestamps
        tokens: tokens,
        isUserMessage: isUserMessage,
        latency: latency,
        textLength: text.length,
      });
    });

    this.messageCount = messages.length;
    this.estimatedTokens = this.estimateTokensFromMessages(messages);

    console.log(
      `Prompt Guide: Tracked ${this.messageCount} messages, ${this.estimatedTokens} tokens`
    );

    // Send batch of messages to track
    if (messagesToTrack.length > 0) {
      this.sendBatchTracking(messagesToTrack);
    }

    this.sendTrackingUpdate();

    return messages.length;
  }

  getMessageId(element) {
    return (
      element.getAttribute("data-message-id") ||
      element.getAttribute("data-testid") ||
      `${element.textContent?.substring(0, 50)}_${
        element.getBoundingClientRect().top
      }`
    );
  }

  processNewMessage(messageElement) {
    const text = messageElement.textContent || "";
    const tokens = this.estimateTokens(text);

    this.messageCount++;
    this.estimatedTokens += tokens;

    const isUserMessage = this.isUserMessage(messageElement);
    const latency = isUserMessage ? 0 : this.estimateResponseLatency();

    this.sendMessageTracking({
      timestamp: Date.now(),
      tokens: tokens,
      isUserMessage: isUserMessage,
      latency: latency,
      textLength: text.length,
    });
  }

  isUserMessage(element) {
    const hostname = window.location.hostname;

    if (hostname.includes("openai.com") || hostname === "chatgpt.com") {
      return element.getAttribute("data-message-author-role") === "user";
    }

    if (hostname === "claude.ai") {
      return element
        .closest("[data-is-streaming]")
        ?.previousElementSibling?.matches("[data-test-render-count]");
    }

    if (hostname === "gemini.google.com") {
      // Check multiple indicators for Gemini
      // User messages: .query-text, user-query-content
      // AI messages: .response-content, model-thoughts, model-response
      return (
        element.classList.contains("query-text") ||
        element.tagName.toLowerCase() === "user-query-content" ||
        element.classList.contains("user-query") ||
        element.matches('[class*="query"]')
      );
    }

    return false;
  }

  estimateTokens(text) {
    const words = text.trim().split(/\s+/).length;
    return Math.ceil(words * 1.3);
  }

  estimateTokensFromMessages(messages) {
    let total = 0;
    messages.forEach((msg) => {
      const text = msg.textContent || "";
      total += this.estimateTokens(text);
    });
    return total;
  }

  estimateResponseLatency() {
    return Math.floor(Math.random() * 2000) + 1000;
  }

  sendBatchTracking(messages) {
    // Use postMessage to communicate with content script (which then forwards to background)
    window.postMessage(
      {
        source: "prompt-guide-tracker",
        action: "trackBatchMessages",
        data: {
          messages: messages,
          hostname: window.location.hostname,
          model: this.detectedModel,
          pageSessionId: this.pageSessionId,
        },
      },
      "*"
    );
  }

  sendMessageTracking(data) {
    // Use postMessage to communicate with content script
    window.postMessage(
      {
        source: "prompt-guide-tracker",
        action: "trackMessage",
        data: {
          ...data,
          hostname: window.location.hostname,
          model: this.detectedModel,
        },
      },
      "*"
    );

    this.sendTrackingUpdate();
  }

  sendTrackingUpdate() {
    // Use postMessage to communicate with content script
    window.postMessage(
      {
        source: "prompt-guide-tracker",
        action: "updateConversationStats",
        data: {
          messageCount: this.messageCount,
          estimatedTokens: this.estimatedTokens,
          hostname: window.location.hostname,
          url: window.location.href,
          pageSessionId: this.pageSessionId,
        },
      },
      "*"
    );
  }

  detectModel() {
    const hostname = window.location.hostname;

    if (hostname === "gemini.google.com") {
      this.detectGeminiModel();
    } else if (hostname === "claude.ai") {
      this.detectClaudeModel();
    } else if (hostname === "chatgpt.com" || hostname === "chat.openai.com") {
      this.detectOpenAIModel();
    }
  }

  detectGeminiModel() {
    // Try multiple selectors for Gemini's model selector
    const selectors = [
      'button[aria-label*="Gemini"]', // Model selector button
      'button[aria-label*="model"]',
      '[class*="model-selector"]',
      'button:has(> span:contains("Gemini"))',
    ];

    for (const selector of selectors) {
      try {
        const modelButton = document.querySelector(selector);
        if (modelButton) {
          const text =
            modelButton.textContent ||
            modelButton.getAttribute("aria-label") ||
            "";

          // Parse model name from text
          if (text.includes("2.5") || text.includes("2.0")) {
            if (text.toLowerCase().includes("flash")) {
              this.detectedModel = "gemini-2.0-flash";
            } else if (text.toLowerCase().includes("pro")) {
              this.detectedModel = "gemini-2.0-pro";
            }
          } else if (text.includes("1.5")) {
            if (text.toLowerCase().includes("flash")) {
              this.detectedModel = "gemini-1.5-flash";
            } else if (text.toLowerCase().includes("pro")) {
              this.detectedModel = "gemini-1.5-pro";
            }
          }
          break;
        }
      } catch (err) {
        // Continue to next selector
      }
    }

    if (!this.detectedModel) {
      this.detectedModel = "google"; // Fallback to provider
    }
  }

  detectClaudeModel() {
    // Claude shows model in the UI, look for it
    const modelText = document.body.innerText;
    if (
      modelText.includes("Claude 3.5 Sonnet") ||
      modelText.includes("claude-3-5-sonnet")
    ) {
      this.detectedModel = "claude-3.5-sonnet";
    } else if (modelText.includes("Claude 3 Opus")) {
      this.detectedModel = "claude-3-opus";
    } else if (modelText.includes("Claude 3 Sonnet")) {
      this.detectedModel = "claude-3-sonnet";
    } else if (modelText.includes("Claude 3 Haiku")) {
      this.detectedModel = "claude-3-haiku";
    } else {
      this.detectedModel = "anthropic";
    }
  }

  detectOpenAIModel() {
    // OpenAI shows model in dropdown
    const modelSelectors = [
      'button[aria-label*="GPT"]',
      '[data-testid*="model-switcher"]',
    ];

    for (const selector of modelSelectors) {
      const modelButton = document.querySelector(selector);
      if (modelButton) {
        const text = modelButton.textContent || "";
        if (text.includes("GPT-4")) {
          if (text.includes("turbo")) {
            this.detectedModel = "gpt-4-turbo";
          } else {
            this.detectedModel = "gpt-4";
          }
        } else if (text.includes("GPT-3.5")) {
          this.detectedModel = "gpt-3.5-turbo";
        }
        break;
      }
    }

    if (!this.detectedModel) {
      this.detectedModel = "openai";
    }
  }

  setupModelObserver() {
    // Watch for model changes in the UI
    const observer = new MutationObserver(() => {
      const oldModel = this.detectedModel;
      this.detectModel();
      if (oldModel !== this.detectedModel) {
        console.log(
          `Prompt Guide: Model changed from ${oldModel} to ${this.detectedModel}`
        );
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  stop() {
    if (this.observer) {
      this.observer.disconnect();
    }
  }
}

if (typeof window !== "undefined" && window.location) {
  const tracker = new MessageTracker();
  tracker.start();
}
