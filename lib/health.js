export class HealthTracker {
  constructor() {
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
    };
    this.metrics = {
      avgLatency: 0,
      errorRate: 0,
      totalRequests: 0,
      successRate: 0,
      avgConfidence: 0,
    };
    this.tokenLimits = {
      'chrome-builtin': {
        contextWindow: 32768,
        warningThreshold: 0.7,
        criticalThreshold: 0.9
      },
      'google': {
        contextWindow: 32768,
        warningThreshold: 0.7,
        criticalThreshold: 0.9
      },
      'anthropic': {
        contextWindow: 200000,
        warningThreshold: 0.7,
        criticalThreshold: 0.9
      },
      'openai': {
        contextWindow: 128000,
        warningThreshold: 0.7,
        criticalThreshold: 0.9
      }
    };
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
    
    const record = {
      timestamp: data.timestamp,
      latency: data.latency || 0,
      tokenCount: data.tokens || 0,
      model: this.currentSession.model || 'unknown',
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

  detectProvider(hostname = '') {
    if (hostname.includes('openai.com') || hostname === 'chatgpt.com') return 'openai';
    if (hostname.includes('claude.ai')) return 'anthropic';
    if (hostname.includes('gemini.google.com') || hostname.includes('bard.google.com')) return 'google';
    if (hostname.includes('copilot.microsoft.com') || hostname.includes('bing.com')) return 'openai';
    return this.currentSession.provider || 'unknown';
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
    const provider = this.currentSession.provider;
    const totalTokens = this.currentSession.totalTokens;
    
    if (!provider || !this.tokenLimits[provider]) {
      return {
        usage: totalTokens,
        limit: 0,
        percentage: 0,
        status: 'unknown'
      };
    }

    const limit = this.tokenLimits[provider].contextWindow;
    const percentage = totalTokens / limit;
    const warningThreshold = this.tokenLimits[provider].warningThreshold;
    const criticalThreshold = this.tokenLimits[provider].criticalThreshold;

    let status = 'healthy';
    if (percentage >= criticalThreshold) {
      status = 'critical';
    } else if (percentage >= warningThreshold) {
      status = 'warning';
    }

    return {
      usage: totalTokens,
      limit: limit,
      percentage: Math.round(percentage * 100),
      status: status,
      remaining: limit - totalTokens
    };
  }

  getHealthStatus() {
    const { avgLatency, errorRate, successRate, avgConfidence } = this.metrics;

    console.log("Health Metrics:", this.metrics);
    let status = "healthy";
    let issues = [];

    if (avgLatency > 5000) {
      status = "degraded";
      issues.push("High latency detected");
    }

    if (errorRate > 0.2) {
      status = "unhealthy";
      issues.push("High error rate");
    }

    if (avgConfidence < 0.6) {
      status = "degraded";
      issues.push("Low confidence responses");
    }

    if (successRate < 0.8) {
      status = "unhealthy";
      issues.push("Low success rate");
    }

    const tokenStatus = this.getTokenUsageStatus();
    if (tokenStatus.status === 'critical') {
      status = 'unhealthy';
      issues.push('Token limit nearly reached');
    } else if (tokenStatus.status === 'warning') {
      if (status === 'healthy') status = 'degraded';
      issues.push('High token usage');
    }

    return {
      status,
      issues,
      metrics: this.metrics,
      tokenUsage: tokenStatus,
      session: {
        id: this.currentSession.id,
        duration: Date.now() - this.currentSession.startTime,
        requests: this.currentSession.requests.length,
        errors: this.currentSession.errors.length,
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
