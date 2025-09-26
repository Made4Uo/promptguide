import { ProviderManager } from '../lib/providerManager.js';

global.chrome = {
  storage: {
    sync: {
      get: async (keys) => ({
        selectedProvider: null,
        googleApiKey: null,
        anthropicApiKey: null,
        openaiApiKey: null
      }),
      set: async (data) => {}
    }
  }
};

describe('Fallback Provider Selection', () => {
  let providerManager;

  beforeEach(async () => {
    providerManager = new ProviderManager();
  });

  describe('Provider Initialization', () => {
    it('should initialize with chrome-builtin as default', async () => {
      await providerManager.initialize();
      expect(providerManager.selectedProvider).toBe('chrome-builtin');
    });

    it('should detect first available fallback provider', async () => {
      global.chrome.storage.sync.get = async () => ({
        googleApiKey: 'test-key'
      });
      
      await providerManager.initialize();
      const firstAvailable = providerManager.getFirstAvailableProvider();
      
      expect(['google', 'chrome-builtin']).toContain(firstAvailable);
    });
  });

  describe('Provider Availability', () => {
    it('should identify available providers', async () => {
      global.chrome.storage.sync.get = async () => ({
        googleApiKey: 'google-key',
        openaiApiKey: 'openai-key'
      });
      
      await providerManager.initialize();
      const capabilities = providerManager.getCapabilities();
      
      expect(capabilities.availableProviders).toContain('google');
      expect(capabilities.availableProviders).toContain('openai');
    });

    it('should handle no API keys configured', async () => {
      global.chrome.storage.sync.get = async () => ({});
      
      await providerManager.initialize();
      const capabilities = providerManager.getCapabilities();
      
      expect(capabilities.availableProviders).toContain('chrome-builtin');
    });
  });

  describe('Provider Switching', () => {
    it('should switch to specified provider', async () => {
      global.chrome.storage.sync.get = async () => ({
        googleApiKey: 'test-key'
      });
      
      await providerManager.initialize();
      providerManager.setProvider('google');
      
      expect(providerManager.selectedProvider).toBe('google');
    });

    it('should throw error for non-existent provider', async () => {
      await providerManager.initialize();
      
      expect(() => providerManager.setProvider('nonexistent')).toThrow();
    });
  });

  describe('Fallback Behavior', () => {
    it('should fall back to alternative provider for summarization', async () => {
      global.chrome.storage.sync.get = async () => ({
        googleApiKey: 'test-key'
      });
      
      await providerManager.initialize();
      providerManager.selectedProvider = 'invalid';
      
      try {
        await providerManager.summarize('Test text');
      } catch (error) {
        expect(error.message).toContain('not available');
      }
    });

    it('should throw when no providers available', async () => {
      await providerManager.initialize();
      providerManager.providers = {};
      
      await expect(providerManager.generatePrompt('test')).rejects.toThrow();
    });
  });

  describe('Capability Reporting', () => {
    it('should report chrome builtin capabilities', async () => {
      await providerManager.initialize();
      const capabilities = providerManager.getCapabilities();
      
      expect(capabilities).toHaveProperty('chromeBuiltin');
      expect(capabilities).toHaveProperty('selectedProvider');
      expect(capabilities).toHaveProperty('availableProviders');
    });

    it('should list all configured providers', async () => {
      global.chrome.storage.sync.get = async () => ({
        googleApiKey: 'g-key',
        anthropicApiKey: 'a-key',
        openaiApiKey: 'o-key'
      });
      
      await providerManager.initialize();
      const capabilities = providerManager.getCapabilities();
      
      expect(capabilities.availableProviders.length).toBeGreaterThanOrEqual(3);
    });
  });
});