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
        console.log("Chrome AI Language Model availability:", promptAvailability);
        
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
        tokenCount: this.estimateTokens(result),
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
        tokenCount: this.estimateTokens(result),
        provider: "chrome-builtin",
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      console.error("Chrome AI Summarizer error:", error);
      return {
        error: error.message,
        latency,
        provider: "chrome-builtin",
      };
    }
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

  estimateTokens(text) {
    return Math.ceil(text.length / 4);
  }

  isAvailable() {
    return this.capabilities?.available || false;
  }
}
