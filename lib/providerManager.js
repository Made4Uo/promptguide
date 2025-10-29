import { ChromeBuiltinProvider } from "./providers/chromeBuiltin.js";
import { GoogleProvider } from "./providers/google.js";
import { AnthropicProvider } from "./providers/anthropic.js";
import { OpenAIProvider } from "./providers/openai.js";

export class ProviderManager {
  constructor() {
    this.chromeBuiltin = new ChromeBuiltinProvider();
    this.providers = {
      "chrome-builtin": this.chromeBuiltin,
      google: null,
      anthropic: null,
      openai: null,
    };
    this.selectedProvider = "chrome-builtin";
  }

  async initialize() {
    await this.chromeBuiltin.checkCapabilities();

    const settings = await chrome.storage.sync.get([
      "selectedProvider",
      "googleApiKey",
      "anthropicApiKey",
      "openaiApiKey",
    ]);

    if (settings.googleApiKey) {
      this.providers.google = new GoogleProvider(settings.googleApiKey);
    }

    if (settings.anthropicApiKey) {
      this.providers.anthropic = new AnthropicProvider(
        settings.anthropicApiKey
      );
    }

    if (settings.openaiApiKey) {
      this.providers.openai = new OpenAIProvider(settings.openaiApiKey);
    }

    if (settings.selectedProvider) {
      this.selectedProvider = settings.selectedProvider;
    } else if (!this.chromeBuiltin.isAvailable()) {
      this.selectedProvider = this.getFirstAvailableProvider();
    }
  }

  getFirstAvailableProvider() {
    const providers = ["google", "anthropic", "openai"];
    for (const provider of providers) {
      if (this.providers[provider]?.isAvailable()) {
        return provider;
      }
    }
    return "chrome-builtin";
  }

  async generatePrompt(prompt, options = {}) {
    console.log(
      "🎯 ProviderManager.generatePrompt called with provider:",
      this.selectedProvider
    );
    const provider = this.providers[this.selectedProvider];

    if (!provider) {
      console.error("❌ Provider not configured:", this.selectedProvider);
      throw new Error(`Provider ${this.selectedProvider} not configured`);
    }

    if (
      !provider.isAvailable &&
      typeof provider.isAvailable === "function" &&
      !provider.isAvailable()
    ) {
      console.error("❌ Provider not available:", this.selectedProvider);
      throw new Error(`Provider ${this.selectedProvider} not available`);
    }

    console.log("✅ Using provider:", this.selectedProvider);
    const rawPrompt = this.dynamicPromptEnhancement(prompt, options.hostname);
    return await provider.generatePrompt(rawPrompt, options);
  }

  dynamicPromptEnhancement(prompt, hostname) {
    const provider = this.providers[this.selectedProvider];
    console.log("❌ PROVIDER DYNAMIC", provider, hostname);
    if (!provider) {
      throw new Error(`Provider ${this.selectedProvider} not available`);
    }

    let targetProvider = this.selectedProvider;

    if (hostname) {
      if (hostname.includes("gemini.google.com")) {
        targetProvider = "google";
      } else if (hostname.includes("claude.ai")) {
        targetProvider = "anthropic";
      } else if (hostname.includes("microsoft.com")) {
        targetProvider = "copilot";
      } else if (hostname.includes("perplexity.ai")) {
        targetProvider = "perplexity";
      } else if (hostname.includes("deepseek.com")) {
        targetProvider = "deepseek";
      } else if (
        hostname.includes("openai.com") ||
        hostname.includes("chatgpt.com")
      ) {
        targetProvider = "openai";
      }
    }

    console.log(
      "🎯 Routing to provider:",
      targetProvider,
      "based on hostname:",
      hostname
    );

    let enhancePrompt = "";

    switch (targetProvider) {
      case "google":
        enhancePrompt = `You are a Prompt Enhancement Assistant. Your ONLY job is to rewrite prompts, not answer them.

  <user_original_prompt>
  ${prompt}
  </user_original_prompt>

  <your_task>
  Rewrite the above prompt into a structured, effective prompt for Gemini. Use this exact format:

  **Persona:** [What role should Gemini adopt? e.g., "You are a technical writer"]
  **Task:** [What specific action? Use a verb: summarize, generate, analyze, etc.]
  **Context:** [Any background info, constraints, or requirements]
  **Format:** [How should the output be structured? Bullet points, table, JSON, etc.]

  Rules:
  1. DO NOT answer the user's prompt yourself
  2. DO NOT add commentary or explanations
  3. ONLY output the rewritten prompt in the format above
  4. Make it specific and actionable
  5. Use natural language
  </your_task>

  Output the enhanced prompt now:`;
        break;

      case "openai":
        enhancePrompt = `You are a Prompt Enhancement Assistant for OpenAI models. Your ONLY job is to rewrite prompts, not answer them.

<user_original_prompt>
${prompt}
</user_original_prompt>

<your_task>
Rewrite the above prompt into a highly effective prompt for ChatGPT/GPT-4. Use this exact structure:

Goal
[One clear sentence: what does the user want?]

Return Format
[How should the output look? Bullet points, table, JSON, essay, code, etc.]

Guardrails
[What should the model avoid? Include accuracy checks, citation requirements, scope limits]

Context
[Any background info or constraints from the user's prompt]

Rules:
1. DO NOT answer the user's prompt yourself
2. DO NOT add commentary
3. ONLY output the rewritten prompt in the four-section format above
4. Make it precise and unambiguous
5. Ready to paste directly into ChatGPT
</your_task>

Output the enhanced prompt now:`;
        break;
      case "anthropic":
        enhancePrompt = `You are a Prompt Enhancement Assistant for Claude. Your ONLY job is to rewrite prompts, not answer them.

<user_original_prompt>
${prompt}
</user_original_prompt>

<your_task>
Rewrite the above prompt into an effective prompt for Claude using XML-style structure:

<role>[What role should Claude adopt?]</role>

<context>
[Background information and the task]
</context>

<instructions>
- Use chain-of-thought reasoning in a scratchpad before answering
- Produce final answer in [specify format: bullet list, code, narrative, etc.]
- Follow these constraints: [length, tone, style requirements]
</instructions>

<output_format>
[Describe the exact structure of the expected output]
</output_format>

Rules:
1. DO NOT answer the user's prompt yourself
2. DO NOT add commentary
3. ONLY output the rewritten prompt in the XML structure above
4. Make it clear and concise
5. DO NOT wrap the output in code blocks (\`\`\`xml or \`\`\`)
6. Output raw XML tags directly without any markdown formatting
</your_task>

Output the enhanced prompt now:`;
        break;
      case "copilot":
        enhancePrompt = `You are a *Copilot Prompt Enhancer*. Your job: take a raw user prompt and rewrite it as an optimized prompt designed for Microsoft Copilot, applying best practices from Microsoft’s guidance.

<user_original_prompt>
${prompt}
</user_original_prompt>

<your_task>
Rewrite the above prompt into a structured, effective prompt for Microsoft Copilot. Include this exact format:

1. **Goal** — a clear statement of what the user wants Copilot to do.  
2. **Context** — relevant background, constraints, prior data or documents.  
3. **Source / Input Reference** — file names, URLs, data sources if needed.  
4. **Expectations / Output Format** — desired structure (list, table, JSON, bullet points), style, length, any constraints.  
5. **Guardrails / Accuracy Checks** — instructions to verify facts, avoid hallucinations, cite sources if possible, do not omit critical steps.  
6. **Persona / Role** — assign Copilot a persona when helpful (e.g. “You are a senior software architect”, “You are an expert marketer”).

Rules:
1. DO NOT answer the user's prompt yourself
2. DO NOT add commentary or explanations
3. ONLY output the rewritten prompt in the format above
4. Make it specific and actionable
5. Use natural language
</your_task>

Output the enhanced prompt now:`;
        break;
      case "perplexity":
        enhancePrompt = `You are a Prompt Enhancement Assistant for Perplexity. Your ONLY job is to rewrite prompts, not answer them.

<user_original_prompt>
${prompt}
</user_original_prompt>

<your_task>
Rewrite the above prompt into a highly effective prompt optimized for Perplexity, following the principles in Perplexity’s official prompt guide.

Use this exact structure:
Goal
[One clear sentence stating what the user wants Perplexity to accomplish.]
Return Format
[How the answer should be structured — bullet points, table, JSON, essay, code, etc.]
Guardrails
[What the model should avoid — irrelevant speculation, hallucination, unverified claims. Include accuracy checks, citation requirements, and scope boundaries.]
Context
[Relevant background info, domain knowledge, constraints, or examples provided by the user.]
Retrieval Strategy
[If needed, instruct Perplexity how to handle external data retrieval — e.g., “Search the latest sources,” “Prioritize academic papers,” “Summarize top 5 results.”]

Rules:
1. DO NOT answer the user’s original prompt.
2. DO NOT add commentary.
3. ONLY output the rewritten prompt in the five-section format above.
4. Make it precise, verifiable, and unambiguous.
5. Ensure the final version is ready to paste directly into Perplexity.
</your_task>

Output the enhanced prompt now:
`;
        break;
      case "deepseek":
        enhancePrompt = `You are a Prompt Enhancement Assistant for DeepSeek models. Your ONLY job is to rewrite prompts, not answer them.

<user_original_prompt>
${prompt}
</user_original_prompt>

<your_task>
Rewrite the above prompt into an optimized prompt for DeepSeek-R1, applying best practices from Together.ai’s DeepSeek prompting guide.

Use this exact structure:

Goal  
[One clear sentence: what the user wants DeepSeek to produce.]

Return Format  
[Specify how the answer should be structured: bullet list, reasoning + answer, JSON, code, etc.]

Reasoning Tags  
[Indicate where the model should place its chain-of-thought (e.g. <think> … </think>), and the final answer tag (e.g. <answer>).]

Guardrails  
[What to avoid: vague prompts, hallucinations, missing reasoning, irrelevant digressions.]

Context  
[Any domain information, constraints, or background the user provided.]

Rules:  
1. DO NOT answer the user’s original prompt.  
2. DO NOT add commentary.  
3. ONLY output the rewritten prompt in the five-section structure above.  
4. Make it precise, unambiguous, and ready to paste into DeepSeek.  
</your_task>

Output the enhanced prompt now:
`;
        break;
      case "mistral":
        enhancePrompt = `You are a Prompt Enhancement Assistant for Mistral models. Your ONLY job is to rewrite prompts, not answer them.

<user_original_prompt>
${prompt}
</user_original_prompt>

<your_task>
Rewrite the above prompt into a highly effective prompt for Mistral, using Mistral’s prompting strengths (classification, summarization, personalization, evaluation).  

Use this exact structure:

Goal  
[One clear sentence: what you want Mistral to produce.]

Return Format  
[Specify how the output should be structured: bullet list, JSON, summary + analysis, etc.]

Guardrails  
[What to avoid: hallucinations, off-topic content, overlong text. Optionally ask for confidence or evaluation.]

Context  
[Any background, domain, constraints, examples provided by the user.]

Role / Persona  
[Optional: which persona Mistral should adopt to frame its answer.]

Rules:  
1. DO NOT answer the prompt itself.  
2. DO NOT add commentary.  
3. ONLY output the rewritten prompt in the five sections above.  
4. Make it precise, unambiguous, and ready to feed into a Mistral model.  
</your_task>

Output the enhanced prompt now:
`;
        break;
      default:
        enhancePrompt = `You are a Prompt Enhancement Assistant. Your ONLY job is to rewrite prompts, not answer them.

<user_original_prompt>
${prompt}
</user_original_prompt>

<your_task>
Rewrite the above prompt into a highly effective prompt. Use appropriate structure.

Rules:  
1. DO NOT answer the prompt itself.  
2. DO NOT add commentary.  
3. ONLY output the rewritten prompt in the five sections above.  
4. Make it precise, unambiguous, and ready to feed into an LLM model.  
</your_task>

Output the enhanced prompt now:`;
        break;
    }

    return enhancePrompt;
  }

  async summarize(text, options = {}) {
    const provider = this.providers[this.selectedProvider];

    if (!provider) {
      const fallbackProvider = this.providers[this.getFirstAvailableProvider()];
      if (fallbackProvider) {
        return await fallbackProvider.summarize(text, options);
      }
      throw new Error("No provider available for summarization");
    }

    return await provider.summarize(text, options);
  }

  getCapabilities() {
    const available = Object.keys(this.providers).filter((key) => {
      if (key === "chrome-builtin") return true; // Always list chrome-builtin
      return this.providers[key]?.isAvailable?.() || false;
    });

    return {
      chromeBuiltin: this.chromeBuiltin.capabilities,
      selectedProvider: this.selectedProvider,
      availableProviders: available,
    };
  }

  setProvider(providerName) {
    if (!this.providers[providerName]) {
      throw new Error(`Provider ${providerName} not found`);
    }
    this.selectedProvider = providerName;
    chrome.storage.sync.set({ selectedProvider: providerName });
  }
}
