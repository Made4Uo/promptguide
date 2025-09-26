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
    };
    this.metrics = {
      avgLatency: 0,
      errorRate: 0,
      totalRequests: 0,
      successRate: 0,
      avgConfidence: 0,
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

    return {
      status,
      issues,
      metrics: this.metrics,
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
