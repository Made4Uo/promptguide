import { tokenCounter } from "../tokenizer.js";

export class OpenAIProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = "https://api.openai.com/v1/chat/completions";
  }

  async generatePrompt(prompt, options = {}) {
    if (!this.apiKey) {
      throw new Error("OpenAI API key not configured");
    }

    const startTime = Date.now();
    const model = options.model || "gpt-3.5-turbo";

    try {
      const response = await fetch(this.baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
          temperature: options.temperature || 0.7,
          max_tokens: options.maxTokens || 2048,
          top_p: options.topP || 1.0,
        }),
      });

      if (!response.ok) {
        throw new Error(
          `OpenAI API error: ${response.status} ${response.statusText}`
        );
      }

      const data = await response.json();
      const latency = Date.now() - startTime;
      const text = data.choices?.[0]?.message?.content || "";

      return {
        text,
        latency,
        model: model,
        tokenCount:
          data.usage?.total_tokens || tokenCounter.countTokens(text, "openai"),
        confidence: this.extractConfidence(data),
        provider: "openai",
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      return {
        error: error.message,
        latency,
        provider: "openai",
      };
    }
  }

  async summarize(text, options = {}) {
    const summaryPrompt = `Summarize the following text:\n\n${text}`;
    return this.generatePrompt(summaryPrompt, { ...options, maxTokens: 500 });
  }

  extractConfidence(data) {
    const finishReason = data.choices?.[0]?.finish_reason;
    if (finishReason === "stop") {
      return 0.9;
    } else if (finishReason === "length") {
      return 0.7;
    }
    return 0.8;
  }

  estimateTokens(text) {
    return tokenCounter.countTokens(text, "openai");
  }

  isAvailable() {
    return !!this.apiKey;
  }
}
