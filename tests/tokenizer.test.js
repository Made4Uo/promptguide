/**
 * Token Counter Tests
 * Tests for the advanced tokenization library
 */

import { tokenCounter } from "../lib/tokenizer.js";

describe("TokenCounter", () => {
  test("should count basic text tokens", () => {
    const text = "Hello world, how are you today?";
    const tokens = tokenCounter.countTokens(text);
    expect(tokens).toBeGreaterThan(0);
    expect(tokens).toBeLessThan(20); // Should be around 8-10 tokens
  });

  test("should handle code content with higher token count", () => {
    const codeText = `
      function calculateTokens(text) {
        const words = text.split(/\\s+/);
        return words.length * 1.3;
      }
    `;
    const tokens = tokenCounter.countTokens(codeText);
    expect(tokens).toBeGreaterThan(10);
  });

  test("should handle different models with appropriate adjustments", () => {
    const text = "This is a test message for token counting";

    const defaultTokens = tokenCounter.countTokens(text, "default");
    const openaiTokens = tokenCounter.countTokens(text, "openai");
    const claudeTokens = tokenCounter.countTokens(text, "anthropic");

    expect(defaultTokens).toBeGreaterThan(0);
    expect(openaiTokens).toBeGreaterThan(0);
    expect(claudeTokens).toBeGreaterThan(0);
  });

  test("should handle CJK (Chinese/Japanese/Korean) text", () => {
    const cjkText = "こんにちは世界 你好世界 안녕 세계";
    const tokens = tokenCounter.countTokens(cjkText);
    expect(tokens).toBeGreaterThan(5);
  });

  test("should handle mixed content types", () => {
    const mixedText = `
      Here's some regular text followed by code:
      \`\`\`javascript
      console.log("Hello world");
      \`\`\`
      And some Chinese: 你好世界
    `;
    const tokens = tokenCounter.countTokens(mixedText);
    expect(tokens).toBeGreaterThan(15);
  });

  test("should use caching for repeated text", () => {
    const text = "This is a test for caching functionality";

    // First call - should compute and cache
    const start1 = performance.now();
    const tokens1 = tokenCounter.countTokens(text);
    const time1 = performance.now() - start1;

    // Second call - should use cache
    const start2 = performance.now();
    const tokens2 = tokenCounter.countTokens(text);
    const time2 = performance.now() - start2;

    expect(tokens1).toBe(tokens2);
    expect(time2).toBeLessThan(time1); // Cache should be faster
  });

  test("should batch count multiple texts", () => {
    const texts = [
      "First test message",
      "Second test message with more content",
      "Third message with code: console.log('test')",
    ];

    const tokenCounts = tokenCounter.batchCountTokens(texts);
    expect(tokenCounts).toHaveLength(3);
    expect(tokenCounts.every((count) => count > 0)).toBe(true);
  });

  test("should estimate cost correctly", () => {
    const tokenCount = 1000;
    const cost = tokenCounter.estimateCost(tokenCount, "gpt-3.5", 0.002);
    expect(cost).toBe(0.002); // 1000 tokens * $0.002 per 1k tokens
  });

  test("should handle empty or invalid input", () => {
    expect(tokenCounter.countTokens("")).toBe(0);
    expect(tokenCounter.countTokens(null)).toBe(0);
    expect(tokenCounter.countTokens(undefined)).toBe(0);
  });

  test("should clear cache when needed", () => {
    const text = "Test text for cache clearing";

    // Add to cache
    tokenCounter.countTokens(text);
    expect(tokenCounter.getCacheSize()).toBeGreaterThan(0);

    // Clear cache
    tokenCounter.clearCache();
    expect(tokenCounter.getCacheSize()).toBe(0);
  });
});
