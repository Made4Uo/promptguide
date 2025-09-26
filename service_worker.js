import { ProviderManager } from './lib/providerManager.js';
import { HealthTracker } from './lib/health.js';
import { HallucinationDetector } from './lib/hallucination.js';
import { PromptEnhancer } from './lib/promptEnhancer.js';
import { Summarizer } from './lib/summarize.js';

let providerManager;
let healthTracker;
let hallucinationDetector;
let promptEnhancer;
let summarizer;

async function initialize() {
  providerManager = new ProviderManager();
  await providerManager.initialize();
  
  healthTracker = new HealthTracker();
  hallucinationDetector = new HallucinationDetector(providerManager);
  promptEnhancer = new PromptEnhancer(providerManager, healthTracker, hallucinationDetector);
  summarizer = new Summarizer(providerManager, healthTracker);
}

chrome.runtime.onInstalled.addListener(async () => {
  await initialize();
  await chrome.storage.sync.set({
    detectHallucinations: true,
    selfConsistencyCheck: false,
    crossProviderCheck: false,
    requireCitations: false,
    enhanceClarity: true
  });
});

chrome.runtime.onStartup.addListener(async () => {
  await initialize();
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request, sender, sendResponse);
  return true;
});

async function handleMessage(request, sender, sendResponse) {
  try {
    if (!providerManager) {
      await initialize();
    }

    switch (request.action) {
      case 'generatePrompt':
        const result = await promptEnhancer.enhanceAndGenerate(
          request.prompt,
          request.options || {}
        );
        summarizer.addToHistory(request.prompt, result.text || result.error);
        sendResponse({ success: true, data: result });
        break;

      case 'summarizeAndStartNew':
        const summaryResult = await summarizer.summarizeAndStartNew(request.options || {});
        sendResponse({ success: true, data: summaryResult });
        break;

      case 'getHealthStatus':
        const health = healthTracker.getHealthStatus();
        sendResponse({ success: true, data: health });
        break;

      case 'getCapabilities':
        const capabilities = providerManager.getCapabilities();
        sendResponse({ success: true, data: capabilities });
        break;

      case 'setProvider':
        providerManager.setProvider(request.provider);
        sendResponse({ success: true });
        break;

      case 'analyzePromptQuality':
        const analysis = await promptEnhancer.analyzePromptQuality(request.prompt);
        sendResponse({ success: true, data: analysis });
        break;

      case 'getConversationStats':
        const stats = {
          conversationLength: summarizer.getConversationLength(),
          totalTokens: summarizer.getTotalTokens()
        };
        sendResponse({ success: true, data: stats });
        break;

      case 'getSummaries':
        const summaries = await summarizer.getSummaries(request.limit || 10);
        sendResponse({ success: true, data: summaries });
        break;

      case 'reinitialize':
        await initialize();
        sendResponse({ success: true });
        break;

      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}