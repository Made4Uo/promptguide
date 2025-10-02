import { tokenCounter } from "./tokenizer.js";

export class Summarizer {
  constructor(providerManager, healthTracker) {
    this.providerManager = providerManager;
    this.healthTracker = healthTracker;
    // Change to per-tab conversation history tracking
    this.conversationHistoryByTab = new Map();
  }

  // Get conversation history for specific tab
  getConversationHistory(tabId = null) {
    if (!tabId) {
      // If no tabId provided, return global history (backward compatibility)
      return Array.from(this.conversationHistoryByTab.values()).flat();
    }
    return this.conversationHistoryByTab.get(tabId) || [];
  }

  // Set conversation history for specific tab
  setConversationHistory(tabId, history) {
    if (tabId) {
      this.conversationHistoryByTab.set(tabId, history);
    }
  }

  // Clear conversation history for specific tab
  clearTabHistory(tabId) {
    if (tabId && this.conversationHistoryByTab.has(tabId)) {
      this.conversationHistoryByTab.delete(tabId);
      console.log(`Cleared conversation history for tab ${tabId}`);
      return true;
    }
    return false;
  }

  addToHistory(userPrompt, assistantResponse, tabId = null) {
    const historyEntry = {
      timestamp: Date.now(),
      userPrompt,
      assistantResponse,
      tokenCount: tokenCounter.countTokens(
        userPrompt + assistantResponse,
        "default"
      ),
    };

    if (tabId) {
      // Add to specific tab's history
      if (!this.conversationHistoryByTab.has(tabId)) {
        this.conversationHistoryByTab.set(tabId, []);
      }
      this.conversationHistoryByTab.get(tabId).push(historyEntry);
    } else {
      // Fallback: add to a default tab (backward compatibility)
      const defaultTabId = "default";
      if (!this.conversationHistoryByTab.has(defaultTabId)) {
        this.conversationHistoryByTab.set(defaultTabId, []);
      }
      this.conversationHistoryByTab.get(defaultTabId).push(historyEntry);
    }
  }

  async summarizeAndStartNew(options = {}) {
    const tabId = options.tabId;
    const conversationHistory = this.getConversationHistory(tabId);

    if (conversationHistory.length === 0) {
      return {
        summary: "No conversation to summarize",
        newSessionId: await this.healthTracker.startNewSession(),
      };
    }

    const conversationText =
      this.formatConversationForSummary(conversationHistory);

    const summaryResult = await this.providerManager.summarize(
      conversationText,
      {
        length: options.length || "medium",
        format: options.format || "plain-text",
        type: options.type || "key-points",
      }
    );

    await this.healthTracker.recordRequest(summaryResult);

    const summary = {
      text: summaryResult.text,
      error: summaryResult.error,
      conversationLength: conversationHistory.length,
      totalTokens: conversationHistory.reduce(
        (sum, item) => sum + item.tokenCount,
        0
      ),
      timestamp: Date.now(),
      provider: summaryResult.provider,
      model: summaryResult.model,
      tabId: tabId,
    };

    await this.saveSummary(summary);

    // Clear the specific tab's history or all if no tabId
    if (tabId) {
      this.clearTabHistory(tabId);
    } else {
      this.conversationHistoryByTab.clear();
    }

    const newSessionId = await this.healthTracker.startNewSession();

    return {
      summary,
      newSessionId,
    };
  }

  formatConversationForSummary(conversationHistory = null) {
    const history = conversationHistory || this.getConversationHistory();
    return history
      .map((item, index) => {
        return `[${index + 1}]\nUser: ${item.userPrompt}\nAssistant: ${
          item.assistantResponse
        }\n`;
      })
      .join("\n---\n\n");
  }

  async saveSummary(summary) {
    const summaries = (await chrome.storage.local.get("summaries")) || {
      summaries: [],
    };
    const summaryList = summaries.summaries || [];

    summaryList.push(summary);

    if (summaryList.length > 50) {
      summaryList.shift();
    }

    await chrome.storage.local.set({ summaries: summaryList });
  }

  async getSummaries(limit = 10) {
    const data = await chrome.storage.local.get("summaries");
    const summaries = data.summaries || [];
    return summaries.slice(-limit).reverse();
  }

  getConversationLength(tabId = null) {
    const history = this.getConversationHistory(tabId);
    return history.length;
  }

  getTotalTokens(tabId = null) {
    const history = this.getConversationHistory(tabId);
    return history.reduce((sum, item) => sum + item.tokenCount, 0);
  }

  clearHistory(tabId = null) {
    if (tabId) {
      this.clearTabHistory(tabId);
    } else {
      // Clear all conversation history
      this.conversationHistoryByTab.clear();
    }
  }

  // Get all active tab IDs that have conversation history
  getActiveTabIds() {
    return Array.from(this.conversationHistoryByTab.keys());
  }

  // Get total number of tabs with conversation history
  getActiveTabCount() {
    return this.conversationHistoryByTab.size;
  }
}
