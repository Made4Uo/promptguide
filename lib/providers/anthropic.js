export class AnthropicProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://api.anthropic.com/v1/messages';
  }

  async generatePrompt(prompt, options = {}) {
    if (!this.apiKey) {
      throw new Error('Anthropic API key not configured');
    }

    const startTime = Date.now();
    const model = options.model || 'claude-3-haiku-20240307';
    
    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: model,
          max_tokens: options.maxTokens || 2048,
          temperature: options.temperature || 0.7,
          messages: [{
            role: 'user',
            content: prompt
          }]
        })
      });

      if (!response.ok) {
        throw new Error(`Anthropic API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const latency = Date.now() - startTime;
      const text = data.content?.[0]?.text || '';

      return {
        text,
        latency,
        model: model,
        tokenCount: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
        confidence: this.extractConfidence(data),
        provider: 'anthropic'
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      return {
        error: error.message,
        latency,
        provider: 'anthropic'
      };
    }
  }

  async summarize(text, options = {}) {
    const summaryPrompt = `Please provide a concise summary of the following text:\n\n${text}`;
    return this.generatePrompt(summaryPrompt, { ...options, maxTokens: 500 });
  }

  extractConfidence(data) {
    if (data.stop_reason === 'end_turn') {
      return 0.9;
    } else if (data.stop_reason === 'max_tokens') {
      return 0.7;
    }
    return 0.8;
  }

  isAvailable() {
    return !!this.apiKey;
  }
}