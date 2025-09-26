export class Summarizer {
  constructor(providerManager, healthTracker) {
    this.providerManager = providerManager;
    this.healthTracker = healthTracker;
    this.conversationHistory = [];
  }

  addToHistory(userPrompt, assistantResponse) {
    this.conversationHistory.push({
      timestamp: Date.now(),
      userPrompt,
      assistantResponse,
      tokenCount: this.estimateTokens(userPrompt + assistantResponse)
    });
  }

  async summarizeAndStartNew(options = {}) {
    if (this.conversationHistory.length === 0) {
      return {
        summary: 'No conversation to summarize',
        newSessionId: await this.healthTracker.startNewSession()
      };
    }

    const conversationText = this.formatConversationForSummary();
    
    const summaryResult = await this.providerManager.summarize(conversationText, {
      length: options.length || 'medium',
      format: options.format || 'plain-text',
      type: options.type || 'key-points'
    });

    await this.healthTracker.recordRequest(summaryResult);

    const summary = {
      text: summaryResult.text,
      error: summaryResult.error,
      conversationLength: this.conversationHistory.length,
      totalTokens: this.conversationHistory.reduce((sum, item) => sum + item.tokenCount, 0),
      timestamp: Date.now(),
      provider: summaryResult.provider,
      model: summaryResult.model
    };

    await this.saveSummary(summary);

    this.conversationHistory = [];

    const newSessionId = await this.healthTracker.startNewSession();

    return {
      summary,
      newSessionId
    };
  }

  formatConversationForSummary() {
    return this.conversationHistory.map((item, index) => {
      return `[${index + 1}]\nUser: ${item.userPrompt}\nAssistant: ${item.assistantResponse}\n`;
    }).join('\n---\n\n');
  }

  async saveSummary(summary) {
    const summaries = await chrome.storage.local.get('summaries') || { summaries: [] };
    const summaryList = summaries.summaries || [];
    
    summaryList.push(summary);
    
    if (summaryList.length > 50) {
      summaryList.shift();
    }

    await chrome.storage.local.set({ summaries: summaryList });
  }

  async getSummaries(limit = 10) {
    const data = await chrome.storage.local.get('summaries');
    const summaries = data.summaries || [];
    return summaries.slice(-limit).reverse();
  }

  estimateTokens(text) {
    return Math.ceil(text.length / 4);
  }

  getConversationLength() {
    return this.conversationHistory.length;
  }

  getTotalTokens() {
    return this.conversationHistory.reduce((sum, item) => sum + item.tokenCount, 0);
  }

  clearHistory() {
    this.conversationHistory = [];
  }
}