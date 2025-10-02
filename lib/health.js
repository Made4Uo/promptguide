import { HallucinationDetector } from './hallucination.js';

export class HealthTracker {
  constructor(providerManager = null) {
    this.currentSession = {
      id: this.generateSessionId(),
      startTime: Date.now(),
      requests: [],
      errors: [],
      totalLatency: 0,
      totalTokens: 0,
      provider: null,
      model: null,
      conversationMessageCount: 0,
      conversationTokens: 0,
      pageSessionId: null,
      conversationHistory: [], // Track conversation for hallucination analysis
    };
    this.metrics = {
      avgLatency: 0,
      errorRate: 0,
      totalRequests: 0,
      successRate: 0,
      avgConfidence: 0,
    };
    
    // Initialize hallucination detector
    this.hallucinationDetector = providerManager 
      ? new HallucinationDetector(providerManager) 
      : null;
    this.cachedHallucinationRisk = {
      overallScore: 0.8, // Default neutral score
      flags: [],
      lastUpdated: 0,
    };
    
    this.modelLimits = {
      // Gemini models
      "gemini-1.5-pro": 2000000,
      "gemini-1.5-flash": 1000000,
      "gemini-1.0-pro": 32768,
      "gemini-pro": 32768,
      "gemini-nano": 32768,

      // Claude models
      "claude-3-opus": 200000,
      "claude-3-sonnet": 200000,
      "claude-3-haiku": 200000,
      "claude-2": 100000,

      // OpenAI models
      "gpt-4-turbo": 128000,
      "gpt-4": 8192,
      "gpt-3.5-turbo": 16385,

      // Provider defaults (when specific model unknown)
      deepseek: 128000,
      google: 1000000, // Default to 1.5 Flash
      anthropic: 200000,
      openai: 128000,
      "chrome-builtin": 32768,
      copilot: 8000,
      perplexity: 8000,
      unknown: 100000,
    };

    this.warningThreshold = 0.7;
    this.criticalThreshold = 0.9;
  }

  generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async recordRequest(result) {
    const record = {
      timestamp: Date.now(),
      latency: result.latency,
      tokenCount: result.tokenCount || 0,
      model: result.model,
      provider: result.provider,
      confidence: result.confidence || 0.5,
      error: result.error || null,
      success: !result.error,
    };

    this.currentSession.requests.push(record);

    if (record.error) {
      this.currentSession.errors.push({
        timestamp: record.timestamp,
        error: record.error,
        provider: record.provider,
      });
    }

    this.currentSession.totalLatency += record.latency;
    this.currentSession.totalTokens += record.tokenCount;
    this.currentSession.provider = record.provider;
    this.currentSession.model = record.model;

    this.updateMetrics();
    await this.saveMetrics();
  }

  recordConversationMessage(data) {
    const provider = this.detectProvider(data.hostname);
    const model =
      data.model || this.currentSession.model || this.detectModel(provider);

    console.log(
      "============Recording message for provider:",
      provider,
      "model:",
      model
    );
    const record = {
      timestamp: data.timestamp,
      latency: data.latency || 0,
      tokenCount: data.tokens || 0,
      model: model,
      provider: provider,
      confidence: 0.8,
      error: null,
      success: true,
      isConversation: true,
    };

    this.currentSession.requests.push(record);
    this.currentSession.totalLatency += record.latency;
    this.currentSession.totalTokens += record.tokenCount;

    if (!this.currentSession.provider) {
      this.currentSession.provider = provider;
    }

    if (!this.currentSession.model) {
      this.currentSession.model = model;
    }

    this.updateMetrics();
    this.saveMetrics();
  }

  updateConversationStats(data) {
    if (data.messageCount !== undefined) {
      this.currentSession.conversationMessageCount = data.messageCount;
    }
    if (data.estimatedTokens !== undefined) {
      this.currentSession.conversationTokens = data.estimatedTokens;
    }
  }

  resetConversationTracking(pageSessionId) {
    console.log(
      "HealthTracker: Resetting conversation tracking for new page session:",
      pageSessionId
    );

    // Keep the overall session but reset conversation-specific tracking
    this.currentSession.requests = this.currentSession.requests.filter(
      (r) => !r.isConversation
    );
    this.currentSession.totalTokens = this.currentSession.requests.reduce(
      (sum, r) => sum + r.tokenCount,
      0
    );
    this.currentSession.totalLatency = this.currentSession.requests.reduce(
      (sum, r) => sum + r.latency,
      0
    );
    this.currentSession.conversationMessageCount = 0;
    this.currentSession.conversationTokens = 0;
    this.currentSession.pageSessionId = pageSessionId;

    this.updateMetrics();
    this.saveMetrics();
  }

  detectProvider(hostname = "") {
    if (hostname.includes("openai.com") || hostname === "chatgpt.com")
      return "openai";
    if (hostname.includes("claude.ai")) return "anthropic";
    if (
      hostname.includes("gemini.google.com") ||
      hostname.includes("bard.google.com")
    )
      return "google";
    if (hostname.includes("copilot.microsoft.com")) return "copilot";
    if (hostname.includes("perplexity.ai")) return "perplexity";
    if (hostname.includes("deepseek.com")) return "deepseek";

    console.log("DETECT provider for hostname:", hostname);
    return this.currentSession.provider || "unknown";
  }

  detectModel(provider) {
    // Return provider default which will be used as fallback
    // The actual model should be detected from the page or API response
    return provider;
  }

  updateMetrics() {
    const requests = this.currentSession.requests;
    const successfulRequests = requests.filter((r) => r.success);

    this.metrics.totalRequests = requests.length;
    this.metrics.avgLatency =
      requests.length > 0
        ? this.currentSession.totalLatency / requests.length
        : 0;
    this.metrics.errorRate =
      requests.length > 0
        ? this.currentSession.errors.length / requests.length
        : 0;
    this.metrics.successRate =
      requests.length > 0 ? successfulRequests.length / requests.length : 1;
    this.metrics.avgConfidence =
      successfulRequests.length > 0
        ? successfulRequests.reduce((sum, r) => sum + r.confidence, 0) /
          successfulRequests.length
        : 0.5;
  }

  async saveMetrics() {
    const anonymizedMetrics = {
      sessionId: this.currentSession.id,
      timestamp: Date.now(),
      totalRequests: this.metrics.totalRequests,
      avgLatency: Math.round(this.metrics.avgLatency),
      errorRate: Math.round(this.metrics.errorRate * 100) / 100,
      successRate: Math.round(this.metrics.successRate * 100) / 100,
      avgConfidence: Math.round(this.metrics.avgConfidence * 100) / 100,
      totalTokens: this.currentSession.totalTokens,
      provider: this.currentSession.provider,
      model: this.currentSession.model,
    };

    await chrome.storage.local.set({
      [`metrics_${this.currentSession.id}`]: anonymizedMetrics,
      currentSessionMetrics: anonymizedMetrics,
    });
  }

  getTokenUsageStatus() {
    const model = this.currentSession.model;
    const provider = this.currentSession.provider;

    // Use conversationTokens if available (current total), otherwise fall back to totalTokens (accumulative)
    const totalTokens =
      this.currentSession.conversationTokens !== undefined
        ? this.currentSession.conversationTokens
        : this.currentSession.totalTokens;

    console.log(
      "MODEL:",
      model,
      "PROVIDER:",
      provider,
      "TOKENS:",
      totalTokens,
      "conversationTokens:",
      this.currentSession.conversationTokens,
      "totalTokens:",
      this.currentSession.totalTokens
    );

    // Try to get limit from specific model first, then provider, then unknown
    let limit =
      this.modelLimits[model] ||
      this.modelLimits[provider] ||
      this.modelLimits["unknown"];

    console.log("TOKEN provider:", provider);

    if (!limit) {
      return {
        usage: totalTokens,
        limit: 0,
        percentage: 0,
        status: "unknown",
      };
    }

    const percentage = (totalTokens / limit) * 100;

    let status = "healthy";
    if (percentage >= this.criticalThreshold * 100) {
      status = "critical";
    } else if (percentage >= this.warningThreshold * 100) {
      status = "warning";
    }

    return {
      usage: totalTokens,
      limit: limit,
      percentage: Math.round(percentage),
      status: status,
      remaining: limit - totalTokens,
    };
  }

  getHealthStatus() {
    const { avgLatency, errorRate, successRate, avgConfidence, totalRequests } =
      this.metrics;

    console.log("⭐ :", this.metrics);
    let status = "healthy";
    let issues = [];

    if (totalRequests === 0) {
      status = "healthy";
      issues.push("No data yet - waiting for conversation activity");
    } else {
      if (avgLatency > 5000) {
        status = "degraded";
        issues.push("High latency detected");
      }

      if (errorRate > 0.2) {
        status = "unhealthy";
        issues.push("High error rate");
      }

      if (avgConfidence < 0.6 && totalRequests > 0) {
        status = "degraded";
        issues.push("Low confidence responses");
      }

      if (successRate < 0.8 && totalRequests > 0) {
        status = "unhealthy";
        issues.push("Low success rate");
      }
    }

    const tokenStatus = this.getTokenUsageStatus();
    console.log("HEALTHSTATUS");
    if (tokenStatus.status === "critical") {
      status = "unhealthy";
      issues.push("Token limit nearly reached");
    } else if (tokenStatus.status === "warning") {
      if (status === "healthy") status = "degraded";
      issues.push("High token usage");
    }

    const hallucinationRisk = {
      overallScore: avgConfidence,
      flags: [],
    };

    return {
      status,
      issues,
      metrics: this.metrics,
      tokenUsage: tokenStatus,
      hallucination: hallucinationRisk,
      session: {
        id: this.currentSession.id,
        duration: Date.now() - this.currentSession.startTime,
        requests: this.currentSession.requests.length,
        errors: this.currentSession.errors.length,
        provider: this.currentSession.provider,
        model: this.currentSession.model,
      },
    };
  }

  async startNewSession() {
    await this.saveMetrics();

    this.currentSession = {
      id: this.generateSessionId(),
      startTime: Date.now(),
      requests: [],
      errors: [],
      totalLatency: 0,
      totalTokens: 0,
      provider: null,
      model: null,
      conversationMessageCount: 0,
      conversationTokens: 0,
      pageSessionId: null,
    };

    this.metrics = {
      avgLatency: 0,
      errorRate: 0,
      totalRequests: 0,
      successRate: 0,
      avgConfidence: 0,
    };

    await chrome.storage.local.set({
      currentSessionMetrics: null,
    });

    return this.currentSession.id;
  }

  getCurrentMetrics() {
    return {
      ...this.metrics,
      sessionId: this.currentSession.id,
      sessionDuration: Date.now() - this.currentSession.startTime,
      totalTokens: this.currentSession.totalTokens,
    };
  }
}
