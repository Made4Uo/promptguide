import { getPlatformConfig } from "./platformSelectors.js";
import { Logger } from "./logger.js";

export class MessageTracker {
  constructor() {
    this.platformConfig = getPlatformConfig();
    Logger.debug(
      "🔧 MessageTracker initialized for:",
      window.location.hostname
    );
    Logger.debug("📋 Platform config:", this.platformConfig);

    this.trackedMessages = new Set();
    this.observer = null;
    this.messageCount = 0;
    this.estimatedTokens = 0;
    this.detectedModel = null;
    this.tokenCounter = null;
    this.tokenCounterReady = false;

    // Initialize token counter asynchronously
    this.initializeTokenCounter();
    this.pageSessionId = `page_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    this.lastUrl = window.location.href;
  }

  async initializeTokenCounter() {
    try {
      const tokenModule = await import("./tokenizer.js");
      this.tokenCounter = tokenModule.tokenCounter;
      this.tokenCounterReady = true;
    } catch (error) {
      console.log(
        "⚠️ Prompt Guide: Advanced tokenizer unavailable (expected in some environments), using optimized fallback"
      );
      console.debug("Tokenizer load error details:", error);
      // Fallback tokenizer for when the advanced one fails to load
      this.tokenCounter = {
        countTokens: (text, model = "default") => {
          if (!text) return 0;

          // Enhanced fallback algorithm
          const words = text
            .trim()
            .split(/\s+/)
            .filter((word) => word.length > 0);
          let tokens = words.length;

          // Adjust for code content
          if (
            text.includes("```") ||
            text.includes("function") ||
            text.includes("class")
          ) {
            tokens *= 1.5;
          }

          // Adjust for CJK content
          if (
            /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/.test(text)
          ) {
            tokens *= 2;
          }

          return Math.ceil(tokens * 1.3);
        },
      };
      this.tokenCounterReady = true;
      console.log("✅ Prompt Guide: Fallback tokenizer active and ready");
    }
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
        console.log(
          `🔄 Prompt Guide: URL changed from ${this.lastUrl} to ${currentUrl}`
        );

        // Check if this is a significant navigation (new chat)
        if (this.isNewConversation(this.lastUrl, currentUrl)) {
          console.log(
            `🆕 Prompt Guide: New conversation detected, resetting stats`
          );
          this.resetStats();

          // Notify sidebar about conversation change
          this.notifyConversationChange(currentUrl);
        } else {
          console.log(`🔄 Prompt Guide: URL changed but same conversation`);
          // Even if same conversation, check for new messages
          const previousCount = this.messageCount;
          const previousTokens = this.estimatedTokens;

          this.trackExistingMessages();

          // Send update if counts changed
          if (
            this.messageCount !== previousCount ||
            this.estimatedTokens !== previousTokens
          ) {
            console.log(
              `📊 Message count updated: ${this.messageCount} messages, ${this.estimatedTokens} tokens`
            );
            this.sendTrackingUpdate();
          }
        }
        this.lastUrl = currentUrl;
      }
    }, 1000);
  }

  notifyConversationChange(newUrl) {
    // Send message to notify about conversation change
    window.postMessage(
      {
        source: "prompt-guide-tracker",
        action: "conversationChanged",
        data: {
          newUrl: newUrl,
          hostname: window.location.hostname,
          timestamp: Date.now(),
          pageSessionId: this.pageSessionId,
        },
      },
      "*"
    );

    // Also send immediate stats update with reset values
    this.sendTrackingUpdate();
  }

  isNewConversation(oldUrl, newUrl) {
    const hostname = window.location.hostname;

    // Platform-specific checks for new conversations
    if (
      hostname.includes("chatgpt.com") ||
      hostname.includes("chat.openai.com")
    ) {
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

    if (hostname.includes("gemini.google.com")) {
      // Gemini uses different URL patterns for conversations
      const oldConvId = oldUrl.match(/\/chat\/([^\/\?]+)/)?.[1];
      const newConvId = newUrl.match(/\/chat\/([^\/\?]+)/)?.[1];

      // Also check for new conversation indicators in the URL
      const isNewChat = newUrl.includes("/chat") && !oldUrl.includes("/chat");

      return oldConvId !== newConvId || isNewChat;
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
    const maxAttempts = 3;
    const delays = [1000, 2000, 3000, 5000, 10000]; // Progressive delays

    setTimeout(() => {
      const foundCount = this.trackExistingMessages();

      if (foundCount === 0 && attempt < maxAttempts - 1) {
        this.retryTrackExisting(attempt + 1);
      }
    }, delays[attempt]);
  }

  setupObserver() {
    const messageSelector = this.platformConfig.messageSelector;
    if (!messageSelector) return;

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

  checkForNewMessages(node) {
    const selector = this.platformConfig.messageSelector;

    let messages = [];

    if (selector) {
      // Handle both single selector and multiple selectors (comma-separated)
      if (selector.includes(",")) {
        // Multiple selectors - split and try each one
        const selectors = selector.split(",").map((s) => s.trim());
        console.log(`🔍 Multiple selectors detected: ${selectors.join(", ")}`);

        for (const singleSelector of selectors) {
          try {
            // Check if the node itself matches
            if (node.matches?.(singleSelector)) {
              messages.push(node);
            }
            // Also check children
            if (node.querySelectorAll) {
              const found = Array.from(node.querySelectorAll(singleSelector));
              messages.push(...found);
            }
          } catch (e) {
            console.log(`❌ Invalid selector: ${singleSelector}`, e);
          }
        }
      } else {
        // Single selector - original logic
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
      }
    }

    if (messages.length > 0) {
      console.log(`✅ Found ${messages.length} messages to process`);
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
    const selector = this.platformConfig.messageSelector;
    Logger.debug(
      `🔍 Prompt Guide: Looking for existing messages with selector: ${selector}`
    );

    let messages = [];

    if (selector) {
      if (selector.includes(",")) {
        const selectors = selector.split(",").map((s) => s.trim());
        Logger.debug(`🔍 Multiple selectors detected: ${selectors.join(", ")}`);

        for (const singleSelector of selectors) {
          try {
            const found = Array.from(document.querySelectorAll(singleSelector));
            messages.push(...found);
            Logger.debug(
              `🔍 Found ${found.length} messages with selector: ${singleSelector}`
            );
          } catch (e) {
            Logger.debug(`❌ Invalid selector: ${singleSelector}`, e);
          }
        }
      } else {
        messages = Array.from(document.querySelectorAll(selector));
      }

      Logger.debug(
        `🔍 Found ${messages.length} total messages with specific selector(s)`
      );
    }

    // Process each message for tracking - only count new ones
    const messagesToTrack = [];
    let newMessagesFound = 0;

    messages.forEach((msg) => {
      const messageId = this.getMessageId(msg);

      // Only process if this is a truly new message
      if (!this.trackedMessages.has(messageId)) {
        this.trackedMessages.add(messageId);
        newMessagesFound++;

        const text = msg.textContent || "";
        const tokens = this.estimateTokens(text);
        const isUserMessage = this.isUserMessage(msg);
        const latency = isUserMessage ? 0 : this.estimateResponseLatency();

        messagesToTrack.push({
          timestamp: Date.now() - newMessagesFound * 1000, // Spread timestamps for new messages
          tokens: tokens,
          isUserMessage: isUserMessage,
          latency: latency,
          textLength: text.length,
        });
      }
    });

    // Always set counts based on actual DOM state, not incremental changes
    this.messageCount = messages.length;
    this.estimatedTokens = this.estimateTokensFromMessages(messages);

    if (newMessagesFound > 0) {
      console.log(
        `📊 Found ${newMessagesFound} new messages. Total: ${this.messageCount} messages, ${this.estimatedTokens} tokens`
      );
    }

    // Send batch of messages to track
    if (messagesToTrack.length > 0) {
      this.sendBatchTracking(messagesToTrack);
    }

    this.sendTrackingUpdate();

    return messages.length;
  }

  getMessageId(element) {
    // More robust message ID generation to prevent duplicates
    const dataId =
      element.getAttribute("data-message-id") ||
      element.getAttribute("data-testid") ||
      element.getAttribute("data-message-index");

    if (dataId) {
      return dataId;
    }

    // Fallback: create a unique ID based on element properties
    const textHash = element.textContent
      ?.substring(0, 100)
      .replace(/\s+/g, " ")
      .trim();
    const rect = element.getBoundingClientRect();
    const tagName = element.tagName.toLowerCase();
    const className = element.className.toString().substring(0, 50);

    // Create a more unique identifier
    const uniqueId = `${tagName}_${className}_${textHash}_${rect.top}_${
      rect.left
    }_${Date.now()}`;

    return uniqueId;
  }

  processNewMessage(messageElement) {
    const text = messageElement.textContent || "";
    const tokens = this.estimateTokens(text);

    // Don't increment counts here - let trackExistingMessages() handle the accurate count
    // This prevents double-counting issues

    const isUserMessage = this.isUserMessage(messageElement);
    const latency = isUserMessage ? 0 : this.estimateResponseLatency();

    console.log(`🆕 New message detected! Will recount on next scan.`);

    this.sendMessageTracking({
      timestamp: Date.now(),
      tokens: tokens,
      isUserMessage: isUserMessage,
      latency: latency,
      textLength: text.length,
    });

    // Trigger an immediate recount to get accurate numbers
    setTimeout(() => {
      const previousCount = this.messageCount;
      const previousTokens = this.estimatedTokens;

      this.trackExistingMessages();

      if (
        this.messageCount !== previousCount ||
        this.estimatedTokens !== previousTokens
      ) {
        console.log(
          `📊 Accurate recount: ${this.messageCount} messages, ${this.estimatedTokens} tokens`
        );
        this.sendTrackingUpdate();
      }
    }, 500); // Small delay to ensure DOM is stable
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
    if (this.tokenCounter) {
      return this.tokenCounter.countTokens(
        text,
        this.detectedModel || "unknown"
      );
    }
    // Fallback if tokenCounter not ready yet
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
