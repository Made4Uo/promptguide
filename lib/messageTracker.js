import { getPlatformConfig } from "./platformSelectors.js";

export class MessageTracker {
  constructor() {
    this.platformConfig = getPlatformConfig();
    this.trackedMessages = new Set();
    this.observer = null;
    this.messageCount = 0;
    this.estimatedTokens = 0;
  }

  start() {
    if (!this.platformConfig) {
      console.log("Platform not supported for message tracking");
      return;
    }

    this.setupObserver();
    this.trackExistingMessages();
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
      "chat.openai.com": '[data-message-author-role]',
      "chatgpt.com": '[data-message-author-role]',
      "claude.ai": '[data-test-render-count]',
      "gemini.google.com": '.model-response-text, .user-query',
      "perplexity.ai": '.prose',
      "www.perplexity.ai": '.prose',
      "copilot.microsoft.com": '[data-content]',
      "poe.com": '.Message',
    };

    return selectors[hostname];
  }

  checkForNewMessages(node) {
    const selector = this.getMessageSelectors();
    if (!selector) return;

    const messages = node.matches?.(selector)
      ? [node]
      : node.querySelectorAll?.(selector) || [];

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
    if (!selector) return;

    const messages = document.querySelectorAll(selector);
    messages.forEach((msg) => {
      const messageId = this.getMessageId(msg);
      this.trackedMessages.add(messageId);
    });

    this.messageCount = messages.length;
    this.estimatedTokens = this.estimateTokensFromMessages(messages);
    this.sendTrackingUpdate();
  }

  getMessageId(element) {
    return element.getAttribute("data-message-id") || 
           element.getAttribute("data-testid") ||
           `${element.textContent?.substring(0, 50)}_${element.getBoundingClientRect().top}`;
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
      return element.closest('[data-is-streaming]')?.previousElementSibling?.matches('[data-test-render-count]');
    }
    
    if (hostname === "gemini.google.com") {
      return element.classList.contains("user-query");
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

  sendMessageTracking(data) {
    chrome.runtime.sendMessage({
      action: "trackMessage",
      data: {
        ...data,
        hostname: window.location.hostname,
      },
    }).catch(err => console.log("Tracking error:", err));

    this.sendTrackingUpdate();
  }

  sendTrackingUpdate() {
    chrome.runtime.sendMessage({
      action: "updateConversationStats",
      data: {
        messageCount: this.messageCount,
        estimatedTokens: this.estimatedTokens,
      },
    }).catch(err => console.log("Update error:", err));
  }

  stop() {
    if (this.observer) {
      this.observer.disconnect();
    }
  }
}

if (typeof window !== 'undefined' && window.location) {
  const tracker = new MessageTracker();
  tracker.start();
}