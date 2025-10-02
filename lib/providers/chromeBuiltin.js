import { tokenCounter } from "../tokenizer.js";

export class ChromeBuiltinProvider {
  constructor() {
    this.hasPromptAPI = false;
    this.hasSummarizationAPI = false;
    this.capabilities = null;
  }

  async checkCapabilities() {
    try {
      let promptAvailability = null;
      let promptParams = null;
      let summarizerAvailability = null;

      console.log("🔍 Checking Chrome AI capabilities...");

      // Check Language Model availability according to official docs
      if (typeof LanguageModel !== "undefined") {
        promptAvailability = await LanguageModel.availability();
        console.log(
          "Chrome AI Language Model availability:",
          promptAvailability
        );

        // Model is available if not 'unavailable'
        this.hasPromptAPI = promptAvailability !== "unavailable";

        if (this.hasPromptAPI) {
          // Get model parameters
          try {
            promptParams = await LanguageModel.params();
            this.promptCapabilities = {
              defaultTemperature: promptParams.defaultTemperature || 0.8,
              maxTemperature: promptParams.maxTemperature || 2.0,
              defaultTopK: promptParams.defaultTopK || 3,
              maxTopK: promptParams.maxTopK || 128,
            };
          } catch (err) {
            console.log("Could not get model params:", err);
          }
        }
      }

      // Check Summarizer availability
      if (typeof Summarizer !== "undefined") {
        summarizerAvailability = await Summarizer.availability();
        this.hasSummarizationAPI = summarizerAvailability !== "unavailable";
      }

      this.capabilities = {
        prompt: this.hasPromptAPI,
        promptAvailability: promptAvailability,
        summarization: this.hasSummarizationAPI,
        summarizerAvailability: summarizerAvailability,
        available: this.hasPromptAPI || this.hasSummarizationAPI,
      };

      if (this.promptCapabilities) {
        this.capabilities.promptDetails = {
          available: this.hasPromptAPI,
          availability: promptAvailability,
          ...this.promptCapabilities,
        };
      }

      if (this.hasSummarizationAPI) {
        this.capabilities.summarizationDetails = {
          available: this.hasSummarizationAPI,
          availability: summarizerAvailability,
        };
      }
    } catch (error) {
      this.capabilities = {
        available: false,
        prompt: false,
        summarization: false,
        error: error.message,
      };
    }

    return this.capabilities;
  }

  async generatePrompt(prompt, options = {}) {
    await this.checkCapabilities();

    if (!this.hasPromptAPI) {
      throw new Error("Chrome AI Prompt API not available");
    }

    const startTime = Date.now();
    try {
      // Create session options according to Chrome AI API docs
      const sessionOptions = {};

      // Only add options if they are provided
      if (options.temperature !== undefined) {
        sessionOptions.temperature = options.temperature;
      }
      if (options.topK !== undefined) {
        sessionOptions.topK = options.topK;
      }
      if (options.systemPrompt) {
        sessionOptions.systemPrompt = options.systemPrompt;
      }

      // Create a session using the Chrome AI API
      let session;
      if (typeof LanguageModel !== "undefined") {
        session = await LanguageModel.create(sessionOptions);
      } else {
        throw new Error("Chrome AI Language Model API not accessible");
      }

      console.log("🌟 Created Chrome AI session:", sessionOptions);

      // Generate response
      const result = await session.prompt(prompt);

      // Clean up session if needed
      if (session.destroy) {
        session.destroy();
      }

      const latency = Date.now() - startTime;

      return {
        text: result,
        latency,
        model: "chrome-builtin",
        tokenCount: tokenCounter.countTokens(result, "chrome-builtin"),
        provider: "chrome-builtin",
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      console.error("Chrome AI error:", error);
      return {
        error: error.message,
        latency,
        provider: "chrome-builtin",
      };
    }
  }

  async summarize(text, options = {}) {
    await this.checkCapabilities();

    if (!this.hasSummarizationAPI) {
      throw new Error("Chrome Summarization API not available");
    }

    const startTime = Date.now();
    try {
      // Check text length and chunk if necessary
      const maxChunkSize = 4000; // Conservative limit for Chrome AI Summarizer

      if (text.length > maxChunkSize) {
        console.log(
          `Text too long (${text.length} chars), chunking into smaller pieces...`
        );
        return await this.summarizeInChunks(text, options, startTime);
      }

      const summarizerOptions = {};

      // Add options if provided
      if (options.type) {
        summarizerOptions.type = options.type;
      }
      if (options.format) {
        summarizerOptions.format = options.format;
      }
      if (options.length) {
        summarizerOptions.length = options.length;
      }

      let summarizer;
      if (typeof Summarizer !== "undefined") {
        summarizer = await Summarizer.create(summarizerOptions);
      } else {
        throw new Error("Chrome AI Summarizer API not accessible");
      }

      const result = await summarizer.summarize(text);

      // Clean up if needed
      if (summarizer.destroy) {
        summarizer.destroy();
      }

      const latency = Date.now() - startTime;

      return {
        text: result,
        latency,
        model: "chrome-builtin-summarizer",
        tokenCount: tokenCounter.countTokens(result, "chrome-builtin"),
        provider: "chrome-builtin",
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      console.error("Chrome AI Summarizer error:", error);

      // Handle specific error types
      if (
        error.name === "QuotaExceededError" ||
        error.message.includes("quota") ||
        error.message.includes("Quota")
      ) {
        // Try to chunk the text if it's a quota error
        if (text.length > 1000) {
          console.log("Quota exceeded, attempting to chunk text...");
          try {
            return await this.summarizeInChunks(text, options, startTime);
          } catch (chunkError) {
            return {
              error: `Summarization failed: Text too long and chunking failed. Please try with shorter text. Original error: ${error.message}`,
              latency,
              provider: "chrome-builtin",
            };
          }
        } else {
          return {
            error: `Chrome AI quota exceeded. Please try again later. Error: ${error.message}`,
            latency,
            provider: "chrome-builtin",
          };
        }
      }

      return {
        error: error.message,
        latency,
        provider: "chrome-builtin",
      };
    }
  }

  // Helper method to summarize text in chunks
  async summarizeInChunks(text, options = {}, startTime) {
    const chunkSize = 3000; // Conservative chunk size
    const chunks = [];

    // Split text into manageable chunks, trying to break at sentence boundaries
    for (let i = 0; i < text.length; i += chunkSize) {
      let chunk = text.slice(i, i + chunkSize);

      // Try to break at sentence boundary if we're not at the end
      if (i + chunkSize < text.length) {
        const lastSentenceEnd = Math.max(
          chunk.lastIndexOf("."),
          chunk.lastIndexOf("!"),
          chunk.lastIndexOf("?"),
          chunk.lastIndexOf("\n\n")
        );

        if (lastSentenceEnd > chunkSize * 0.7) {
          // Only break if we're not losing too much text
          chunk = chunk.slice(0, lastSentenceEnd + 1);
          i = i + lastSentenceEnd + 1 - chunkSize; // Adjust index for next iteration
        }
      }

      chunks.push(chunk.trim());
    }

    console.log(`Summarizing ${chunks.length} chunks...`);

    const summaries = [];
    const summarizerOptions = {
      type: options.type || "key-points",
      format: options.format || "plain-text",
      length: "short", // Use shorter summaries for chunks
    };

    // Summarize each chunk
    for (let i = 0; i < chunks.length; i++) {
      try {
        const summarizer = await Summarizer.create(summarizerOptions);
        const chunkSummary = await summarizer.summarize(chunks[i]);
        summaries.push(chunkSummary);

        if (summarizer.destroy) {
          summarizer.destroy();
        }

        // Small delay between chunks to avoid rate limiting
        if (i < chunks.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      } catch (chunkError) {
        console.error(`Failed to summarize chunk ${i + 1}:`, chunkError);
        summaries.push(
          `[Chunk ${i + 1} summary failed: ${chunkError.message}]`
        );
      }
    }

    // Combine all chunk summaries
    const combinedSummary = summaries.join("\n\n");

    // If the combined summary is still long, summarize it once more
    if (combinedSummary.length > 2000 && summaries.length > 1) {
      try {
        const finalSummarizer = await Summarizer.create({
          ...summarizerOptions,
          length: options.length || "medium", // Use original length preference
        });
        const finalSummary = await finalSummarizer.summarize(combinedSummary);

        if (finalSummarizer.destroy) {
          finalSummarizer.destroy();
        }

        const latency = Date.now() - startTime;
        return {
          text: finalSummary,
          latency,
          model: "chrome-builtin-summarizer-chunked",
          tokenCount: tokenCounter.countTokens(finalSummary, "chrome-builtin"),
          provider: "chrome-builtin",
          chunksProcessed: chunks.length,
        };
      } catch (finalError) {
        console.error("Failed to create final summary:", finalError);
        // Return the combined chunk summaries as fallback
        const latency = Date.now() - startTime;
        return {
          text: combinedSummary,
          latency,
          model: "chrome-builtin-summarizer-chunked",
          tokenCount: tokenCounter.countTokens(
            combinedSummary,
            "chrome-builtin"
          ),
          provider: "chrome-builtin",
          chunksProcessed: chunks.length,
          note: "Final summarization failed, returning combined chunk summaries",
        };
      }
    }

    const latency = Date.now() - startTime;
    return {
      text: combinedSummary,
      latency,
      model: "chrome-builtin-summarizer-chunked",
      tokenCount: tokenCounter.countTokens(combinedSummary, "chrome-builtin"),
      provider: "chrome-builtin",
      chunksProcessed: chunks.length,
    };
  }

  async generatePromptStreaming(prompt, options = {}) {
    await this.checkCapabilities();

    if (!this.hasPromptAPI) {
      throw new Error("Chrome AI Prompt API not available");
    }

    const sessionOptions = {};

    // Only add options if they are provided
    if (options.temperature !== undefined) {
      sessionOptions.temperature = options.temperature;
    }
    if (options.topK !== undefined) {
      sessionOptions.topK = options.topK;
    }
    if (options.systemPrompt) {
      sessionOptions.systemPrompt = options.systemPrompt;
    }

    let session;
    if (typeof LanguageModel !== "undefined") {
      session = await LanguageModel.create(sessionOptions);
    } else {
      throw new Error("Chrome AI Language Model API not accessible");
    }

    // Return the streaming response
    return session.promptStreaming(prompt);
  }

  isAvailable() {
    return this.capabilities?.available || false;
  }
}
