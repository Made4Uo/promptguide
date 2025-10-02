/**
 * Advanced Token Counter for AI Models
 * Provides accurate token estimation for various AI models including GPT, Claude, Gemini, etc.
 * Uses improved heuristics and pattern matching for better accuracy than simple character/word counting.
 */

export class TokenCounter {
  constructor() {
    // Token patterns and multipliers for different content types
    this.patterns = {
      // Code patterns (typically more tokens)
      code: /```[\s\S]*?```|`[^`]+`/g,
      // URLs and links
      urls: /https?:\/\/[^\s]+/g,
      // Email addresses
      emails: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
      // Numbers (including decimals, percentages, etc.)
      numbers: /\b\d+(?:\.\d+)?%?\b/g,
      // Special characters and punctuation clusters
      punctuation: /[^\w\s]{2,}/g,
      // Repeated characters (like "..." or "!!!")
      repeated: /(.)\1{2,}/g,
      // Whitespace patterns
      whitespace: /\s+/g,
      // CJK characters (Chinese, Japanese, Korean) - each character is typically 1+ tokens
      cjk: /[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/g,
      // Emoji and symbols
      emoji:
        /[\u{1f600}-\u{1f64f}\u{1f300}-\u{1f5ff}\u{1f680}-\u{1f6ff}\u{1f1e0}-\u{1f1ff}\u{2600}-\u{26ff}\u{2700}-\u{27bf}]/gu,
    };

    // Model-specific token ratios (characters per token average)
    this.modelRatios = {
      "gpt-3.5": 4.0,
      "gpt-4": 3.8,
      claude: 4.2,
      gemini: 4.1,
      "chrome-builtin": 3.9,
      default: 4.0,
    };

    // Cache for performance
    this.cache = new Map();
    this.maxCacheSize = 1000;
  }

  /**
   * Count tokens for text with model-specific accuracy
   * @param {string} text - Text to count tokens for
   * @param {string} model - Model identifier for specific counting rules
   * @param {boolean} useCache - Whether to use caching (default: true)
   * @returns {number} Estimated token count
   */
  countTokens(text, model = "default", useCache = true) {
    if (!text || typeof text !== "string") return 0;

    // Check cache first
    const cacheKey = `${model}:${this.hashText(text)}`;
    if (useCache && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    let tokenCount;

    // Use different strategies based on text characteristics
    if (this.isCodeHeavy(text)) {
      tokenCount = this.countCodeTokens(text, model);
    } else if (this.isCJKHeavy(text)) {
      tokenCount = this.countCJKTokens(text, model);
    } else {
      tokenCount = this.countStandardTokens(text, model);
    }

    // Apply model-specific adjustments
    tokenCount = this.applyModelAdjustments(tokenCount, text, model);

    // Cache result
    if (useCache) {
      this.addToCache(cacheKey, tokenCount);
    }

    return Math.ceil(tokenCount);
  }

  /**
   * Count tokens using standard text analysis
   */
  countStandardTokens(text, model) {
    // Clean and normalize text
    let processedText = text.trim();

    // Count special patterns separately
    const specialCounts = this.countSpecialPatterns(processedText);

    // Remove special patterns from text for standard counting
    let cleanText = this.removeSpecialPatterns(processedText);

    // Split into words and count
    const words = cleanText
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 0);

    // Base token calculation
    let baseTokens = 0;

    for (const word of words) {
      if (word.length <= 3) {
        baseTokens += 1; // Short words are usually 1 token
      } else if (word.length <= 6) {
        baseTokens += 1.2; // Medium words
      } else if (word.length <= 10) {
        baseTokens += 1.5; // Long words
      } else {
        baseTokens += Math.ceil(word.length / 6); // Very long words get split
      }
    }

    // Add special pattern tokens
    return baseTokens + specialCounts;
  }

  /**
   * Count tokens for code-heavy content
   */
  countCodeTokens(text, model) {
    // Code typically has more tokens per character due to syntax
    const codeBlocks = text.match(this.patterns.code) || [];
    let codeTokens = 0;

    for (const block of codeBlocks) {
      // Code blocks: roughly 2.5-3 chars per token
      codeTokens += Math.ceil(block.length / 2.8);
    }

    // Remove code blocks and count remaining text normally
    const textWithoutCode = text.replace(this.patterns.code, "");
    const regularTokens = this.countStandardTokens(textWithoutCode, model);

    return codeTokens + regularTokens;
  }

  /**
   * Count tokens for CJK (Chinese, Japanese, Korean) heavy content
   */
  countCJKTokens(text, model) {
    const cjkChars = text.match(this.patterns.cjk) || [];
    const cjkTokens = cjkChars.length * 1.2; // CJK characters are typically 1+ tokens each

    // Remove CJK characters and count remaining text
    const textWithoutCJK = text.replace(this.patterns.cjk, "");
    const regularTokens = this.countStandardTokens(textWithoutCJK, model);

    return cjkTokens + regularTokens;
  }

  /**
   * Count special patterns (URLs, emails, numbers, etc.)
   */
  countSpecialPatterns(text) {
    let specialTokens = 0;

    // URLs - typically 3-5 tokens each
    const urls = text.match(this.patterns.urls) || [];
    specialTokens += urls.length * 4;

    // Emails - typically 3-4 tokens
    const emails = text.match(this.patterns.emails) || [];
    specialTokens += emails.length * 3;

    // Numbers - typically 1-2 tokens
    const numbers = text.match(this.patterns.numbers) || [];
    specialTokens += numbers.length * 1.3;

    // Emoji - typically 1-2 tokens each
    const emojis = text.match(this.patterns.emoji) || [];
    specialTokens += emojis.length * 1.5;

    return specialTokens;
  }

  /**
   * Remove special patterns from text for clean counting
   */
  removeSpecialPatterns(text) {
    return text
      .replace(this.patterns.urls, " ")
      .replace(this.patterns.emails, " ")
      .replace(this.patterns.numbers, " ")
      .replace(this.patterns.emoji, " ")
      .replace(this.patterns.code, " ")
      .replace(this.patterns.punctuation, " ")
      .replace(this.patterns.whitespace, " ");
  }

  /**
   * Apply model-specific adjustments
   */
  applyModelAdjustments(baseCount, text, model) {
    const ratio = this.modelRatios[model] || this.modelRatios.default;

    // Adjust based on text characteristics
    let adjustment = 1.0;

    // Longer texts tend to have slightly more efficient tokenization
    if (text.length > 5000) {
      adjustment *= 0.95;
    } else if (text.length < 100) {
      adjustment *= 1.1; // Very short texts can be less efficient
    }

    // Technical content adjustment
    if (this.isTechnical(text)) {
      adjustment *= 1.15;
    }

    return baseCount * adjustment;
  }

  /**
   * Check if text is code-heavy
   */
  isCodeHeavy(text) {
    const codeMatches = text.match(this.patterns.code) || [];
    const codeLength = codeMatches.reduce(
      (sum, match) => sum + match.length,
      0
    );
    return codeLength > text.length * 0.2; // >20% code
  }

  /**
   * Check if text is CJK-heavy
   */
  isCJKHeavy(text) {
    const cjkMatches = text.match(this.patterns.cjk) || [];
    return cjkMatches.length > text.length * 0.1; // >10% CJK characters
  }

  /**
   * Check if text is technical
   */
  isTechnical(text) {
    const technicalPatterns = [
      /\b(?:API|HTTP|JSON|XML|SQL|CSS|HTML|JavaScript|Python|React|Vue|Angular)\b/gi,
      /\b(?:function|class|method|variable|array|object|database|server|client)\b/gi,
      /\b(?:algorithm|implementation|configuration|deployment|optimization)\b/gi,
    ];

    return technicalPatterns.some((pattern) => pattern.test(text));
  }

  /**
   * Simple hash function for caching
   */
  hashText(text) {
    let hash = 0;
    for (let i = 0; i < Math.min(text.length, 100); i++) {
      const char = text.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash;
  }

  /**
   * Add result to cache with size management
   */
  addToCache(key, value) {
    if (this.cache.size >= this.maxCacheSize) {
      // Remove oldest entries (simple FIFO)
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }

  /**
   * Clear the cache
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxCacheSize,
    };
  }

  /**
   * Get cache size for monitoring
   */
  getCacheSize() {
    return this.cache.size;
  }

  /**
   * Batch count tokens for multiple texts
   */
  batchCountTokens(texts, model = "default") {
    return texts.map((text) => this.countTokens(text, model));
  }

  /**
   * Estimate cost based on token count and pricing
   */
  estimateCost(tokenCount, model = "gpt-3.5", costPer1kTokens = 0.002) {
    return (tokenCount / 1000) * costPer1kTokens;
  }
}

// Export singleton instance
export const tokenCounter = new TokenCounter();

// Export utility functions for backward compatibility
export function estimateTokens(text, model = "default") {
  return tokenCounter.countTokens(text, model);
}

export function estimateTokensAdvanced(text, options = {}) {
  const { model = "default", useCache = true } = options;
  return tokenCounter.countTokens(text, model, useCache);
}
