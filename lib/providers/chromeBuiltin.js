export class ChromeBuiltinProvider {
  constructor() {
    this.hasPromptAPI = false;
    this.hasSummarizationAPI = false;
    this.capabilities = null;
  }

  async checkCapabilities() {
    try {
      let promptAvailability = null;
      let summarizerAvailability = null;
      let promptParams = null;

      console.log("🔍 Checking Chrome Builtin capabilities...", self.ai);
      if (
        typeof self !== "undefined" &&
        typeof self.ai !== "undefined" &&
        self.ai?.languageModel
      ) {
        promptAvailability = await self.ai.languageModel.capabilities();
        this.hasPromptAPI = promptAvailability?.available === "readily";

        if (this.hasPromptAPI) {
          promptParams = {
            defaultTemperature: promptAvailability.defaultTemperature,
            maxTemperature: promptAvailability.maxTemperature,
            defaultTopK: promptAvailability.defaultTopK,
            maxTopK: promptAvailability.maxTopK,
          };
        }
      } else if (typeof LanguageModel !== "undefined") {
        const availability = await LanguageModel.availability();
        this.hasPromptAPI =
          availability === "readily" || availability === "available";

        if (this.hasPromptAPI) {
          const params = await LanguageModel.params();
          promptParams = {
            defaultTemperature: params.defaultTemperature,
            maxTemperature: params.maxTemperature,
            defaultTopK: params.defaultTopK,
            maxTopK: params.maxTopK,
          };
          console.log("😃Prompt Params:", promptParams);
        }
      }

      if (
        typeof self !== "undefined" &&
        typeof self.ai !== "undefined" &&
        self.ai?.summarizer
      ) {
        summarizerAvailability = await self.ai.summarizer.capabilities();
        this.hasSummarizationAPI =
          summarizerAvailability?.available === "readily" ||
          availability === "available";
      } else if (typeof Summarizer !== "undefined") {
        const availability = await Summarizer.availability();
        this.hasSummarizationAPI =
          availability === "readily" || availability === "available";
      }

      this.capabilities = {
        prompt: this.hasPromptAPI,
        summarization: this.hasSummarizationAPI,
        available: this.hasPromptAPI || this.hasSummarizationAPI,
      };

      if (promptParams) {
        this.capabilities.promptDetails = {
          available: this.hasPromptAPI,
          ...promptParams,
        };
      }

      if (summarizerAvailability) {
        this.capabilities.summarizationDetails = {
          available: this.hasSummarizationAPI,
          supportsType: summarizerAvailability.supportsType,
          supportsFormat: summarizerAvailability.supportsFormat,
          supportsLength: summarizerAvailability.supportsLength,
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
      throw new Error("Chrome Prompt API not available");
    }

    const startTime = Date.now();
    try {
      const sessionOptions = {
        temperature:
          options.temperature ||
          this.capabilities?.promptDetails?.defaultTemperature ||
          1.0,
        topK:
          options.topK || this.capabilities?.promptDetails?.defaultTopK || 3,
        outputLanguage: options.outputLanguage || "en",
      };

      if (options.systemPrompt) {
        sessionOptions.systemPrompt = options.systemPrompt;
      }

      let session;
      if (
        typeof self !== "undefined" &&
        typeof self.ai !== "undefined" &&
        self.ai?.languageModel
      ) {
        session = await self.ai.languageModel.create(sessionOptions);
      } else if (typeof LanguageModel !== "undefined") {
        session = await LanguageModel.create(sessionOptions);
      } else {
        throw new Error("LanguageModel API not accessible");
      }

      console.log("🌟 Created Chrome Builtin session with options:", session);

      const result = await session.prompt(prompt, {
        signal: options.signal,
      });

      const latency = Date.now() - startTime;

      return {
        text: result,
        latency,
        model: "chrome-builtin-gemini-nano",
        tokenCount: this.estimateTokens(result),
        provider: "chrome-builtin",
      };
    } catch (error) {
      const latency = Date.now() - startTime;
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

      if (
        options.type &&
        this.capabilities?.summarizationDetails?.supportsType?.(options.type)
      ) {
        summarizerOptions.type = options.type;
      }

      if (
        options.format &&
        this.capabilities?.summarizationDetails?.supportsFormat?.(
          options.format
        )
      ) {
        summarizerOptions.format = options.format;
      }

      if (
        options.length &&
        this.capabilities?.summarizationDetails?.supportsLength?.(
          options.length
        )
      ) {
        summarizerOptions.length = options.length;
      }

      if (options.sharedContext) {
        summarizerOptions.sharedContext = options.sharedContext;
      }

      let summarizer;
      if (
        typeof self !== "undefined" &&
        typeof self.ai !== "undefined" &&
        self.ai?.summarizer
      ) {
        summarizer = await self.ai.summarizer.create(summarizerOptions);
      } else if (typeof Summarizer !== "undefined") {
        summarizer = await Summarizer.create(summarizerOptions);
      } else {
        throw new Error("Summarizer API not accessible");
      }

      const result = await summarizer.summarize(text, {
        signal: options.signal,
        context: options.context,
      });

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
      throw new Error("Chrome Prompt API not available");
    }

    const sessionOptions = {
      temperature:
        options.temperature ||
        this.capabilities?.promptDetails?.defaultTemperature ||
        1.0,
      topK: options.topK || this.capabilities?.promptDetails?.defaultTopK || 3,
      outputLanguage: options.outputLanguage || "en",
    };

    if (options.systemPrompt) {
      sessionOptions.systemPrompt = options.systemPrompt;
    }

    let session;
    if (
      typeof self !== "undefined" &&
      typeof self.ai !== "undefined" &&
      self.ai?.languageModel
    ) {
      session = await self.ai.languageModel.create(sessionOptions);
    } else if (typeof LanguageModel !== "undefined") {
      session = await LanguageModel.create(sessionOptions);
    } else {
      throw new Error("LanguageModel API not accessible");
    }

    return session.promptStreaming(prompt, {
      signal: options.signal,
    });
  }

  estimateTokens(text) {
    return Math.ceil(text.length / 4);
  }

  isAvailable() {
    return this.capabilities?.available || false;
  }
}
