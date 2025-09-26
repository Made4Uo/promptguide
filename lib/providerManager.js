import { ChromeBuiltinProvider } from './providers/chromeBuiltin.js';
import { GoogleProvider } from './providers/google.js';
import { AnthropicProvider } from './providers/anthropic.js';
import { OpenAIProvider } from './providers/openai.js';

export class ProviderManager {
  constructor() {
    this.chromeBuiltin = new ChromeBuiltinProvider();
    this.providers = {
      'chrome-builtin': this.chromeBuiltin,
      'google': null,
      'anthropic': null,
      'openai': null
    };
    this.selectedProvider = 'chrome-builtin';
  }

  async initialize() {
    await this.chromeBuiltin.checkCapabilities();
    
    const settings = await chrome.storage.sync.get(['selectedProvider', 'googleApiKey', 'anthropicApiKey', 'openaiApiKey']);
    
    if (settings.googleApiKey) {
      this.providers.google = new GoogleProvider(settings.googleApiKey);
    }
    
    if (settings.anthropicApiKey) {
      this.providers.anthropic = new AnthropicProvider(settings.anthropicApiKey);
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
    const providers = ['google', 'anthropic', 'openai'];
    for (const provider of providers) {
      if (this.providers[provider]?.isAvailable()) {
        return provider;
      }
    }
    return 'chrome-builtin';
  }

  async generatePrompt(prompt, options = {}) {
    const provider = this.providers[this.selectedProvider];
    
    if (!provider) {
      throw new Error(`Provider ${this.selectedProvider} not configured`);
    }
    
    if (!provider.isAvailable && typeof provider.isAvailable === 'function' && !provider.isAvailable()) {
      throw new Error(`Provider ${this.selectedProvider} not available`);
    }

    return await provider.generatePrompt(prompt, options);
  }

  async summarize(text, options = {}) {
    const provider = this.providers[this.selectedProvider];
    
    if (!provider) {
      const fallbackProvider = this.providers[this.getFirstAvailableProvider()];
      if (fallbackProvider) {
        return await fallbackProvider.summarize(text, options);
      }
      throw new Error('No provider available for summarization');
    }
    
    return await provider.summarize(text, options);
  }

  getCapabilities() {
    return {
      chromeBuiltin: this.chromeBuiltin.capabilities,
      selectedProvider: this.selectedProvider,
      availableProviders: Object.keys(this.providers).filter(key => 
        this.providers[key]?.isAvailable?.() || false
      )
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