import { ChromeBuiltinProvider } from '../lib/providers/chromeBuiltin.js';
import { GoogleProvider } from '../lib/providers/google.js';
import { AnthropicProvider } from '../lib/providers/anthropic.js';
import { OpenAIProvider } from '../lib/providers/openai.js';

describe('Capability Detection', () => {
  describe('ChromeBuiltinProvider', () => {
    it('should detect when Chrome AI APIs are not available', async () => {
      const provider = new ChromeBuiltinProvider();
      const capabilities = await provider.checkCapabilities();
      
      expect(capabilities).toBeDefined();
      expect(capabilities).toHaveProperty('available');
      expect(capabilities).toHaveProperty('prompt');
      expect(capabilities).toHaveProperty('summarization');
    });

    it('should return false for isAvailable when APIs are not present', () => {
      const provider = new ChromeBuiltinProvider();
      provider.capabilities = { available: false };
      
      expect(provider.isAvailable()).toBe(false);
    });

    it('should throw error when generating prompt without API', async () => {
      const provider = new ChromeBuiltinProvider();
      provider.hasPromptAPI = false;
      
      await expect(provider.generatePrompt('test')).rejects.toThrow('Chrome Prompt API not available');
    });

    it('should throw error when summarizing without API', async () => {
      const provider = new ChromeBuiltinProvider();
      provider.hasSummarizationAPI = false;
      
      await expect(provider.summarize('test')).rejects.toThrow('Chrome Summarization API not available');
    });
  });

  describe('GoogleProvider', () => {
    it('should not be available without API key', () => {
      const provider = new GoogleProvider();
      expect(provider.isAvailable()).toBe(false);
    });

    it('should be available with API key', () => {
      const provider = new GoogleProvider('test-key');
      expect(provider.isAvailable()).toBe(true);
    });

    it('should throw error when generating without API key', async () => {
      const provider = new GoogleProvider();
      await expect(provider.generatePrompt('test')).rejects.toThrow('Google API key not configured');
    });
  });

  describe('AnthropicProvider', () => {
    it('should not be available without API key', () => {
      const provider = new AnthropicProvider();
      expect(provider.isAvailable()).toBe(false);
    });

    it('should be available with API key', () => {
      const provider = new AnthropicProvider('test-key');
      expect(provider.isAvailable()).toBe(true);
    });

    it('should throw error when generating without API key', async () => {
      const provider = new AnthropicProvider();
      await expect(provider.generatePrompt('test')).rejects.toThrow('Anthropic API key not configured');
    });
  });

  describe('OpenAIProvider', () => {
    it('should not be available without API key', () => {
      const provider = new OpenAIProvider();
      expect(provider.isAvailable()).toBe(false);
    });

    it('should be available with API key', () => {
      const provider = new OpenAIProvider('test-key');
      expect(provider.isAvailable()).toBe(true);
    });

    it('should throw error when generating without API key', async () => {
      const provider = new OpenAIProvider();
      await expect(provider.generatePrompt('test')).rejects.toThrow('OpenAI API key not configured');
    });
  });
});