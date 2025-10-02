import { tokenCounter } from "../tokenizer.js";

export class GoogleProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = "https://generativelanguage.googleapis.com/v1beta/models";
  }

  async generatePrompt(prompt, options = {}) {
    if (!this.apiKey) {
      throw new Error("Google API key not configured");
    }

    const startTime = Date.now();
    const model = options.model || "gemini-pro";

    try {
      const response = await fetch(
        `${this.baseUrl}/${model}:generateContent?key=${this.apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }],
              },
            ],
            generationConfig: {
              temperature: options.temperature || 0.7,
              topK: options.topK || 40,
              topP: options.topP || 0.95,
              maxOutputTokens: options.maxTokens || 2048,
            },
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Google API error: ${response.status} ${response.statusText}`
        );
      }

      const data = await response.json();
      const latency = Date.now() - startTime;
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

      return {
        text,
        latency,
        model: model,
        tokenCount:
          data.usageMetadata?.totalTokenCount ||
          tokenCounter.countTokens(text, "google"),
        confidence: this.extractConfidence(data),
        provider: "google",
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      return {
        error: error.message,
        latency,
        provider: "google",
      };
    }
  }

  async summarize(text, options = {}) {
    const summaryPrompt = `Summarize the following text concisely:\n\n${text}`;
    return this.generatePrompt(summaryPrompt, { ...options, maxTokens: 500 });
  }

  extractConfidence(data) {
    const safetyRatings = data.candidates?.[0]?.safetyRatings || [];
    const highConfidence = safetyRatings.every(
      (rating) =>
        rating.probability === "NEGLIGIBLE" || rating.probability === "LOW"
    );
    return highConfidence ? 0.9 : 0.7;
  }

  estimateTokens(text) {
    return tokenCounter.countTokens(text, "google");
  }

  isAvailable() {
    return !!this.apiKey;
  }
}
