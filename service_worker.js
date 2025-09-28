import { ProviderManager } from "./lib/providerManager.js";
import { HealthTracker } from "./lib/health.js";
import { HallucinationDetector } from "./lib/hallucination.js";
import { PromptEnhancer } from "./lib/promptEnhancer.js";
import { Summarizer } from "./lib/summarize.js";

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
  promptEnhancer = new PromptEnhancer(
    providerManager,
    healthTracker,
    hallucinationDetector
  );
  summarizer = new Summarizer(providerManager, healthTracker);
}

chrome.runtime.onInstalled.addListener(async () => {
  console.log("🔧 SERVICE WORKER INSTALLED");
  await initialize();
  await chrome.storage.sync.set({
    detectHallucinations: true,
    selfConsistencyCheck: false,
    crossProviderCheck: false,
    requireCitations: false,
    enhanceClarity: true,
  });
});

chrome.runtime.onStartup.addListener(async () => {
  console.log("🌟 SERVICE WORKER STARTUP");
  await initialize();
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request, sender, sendResponse);
  return true;
});

async function savePromptToStorage(prompt, timestamp) {
  try {
    const result = await chrome.storage.local.get(["savedPrompts"]);
    const savedPrompts = result.savedPrompts || [];

    savedPrompts.unshift({
      id: Date.now(),
      prompt,
      timestamp,
      date: new Date(timestamp).toLocaleString(),
    });

    if (savedPrompts.length > 100) {
      savedPrompts.pop();
    }

    await chrome.storage.local.set({ savedPrompts });
    return true;
  } catch (error) {
    console.error("Error saving prompt:", error);
    return false;
  }
}

async function getSavedPrompts(limit = 50) {
  try {
    const result = await chrome.storage.local.get(["savedPrompts"]);
    const savedPrompts = result.savedPrompts || [];
    return savedPrompts.slice(0, limit);
  } catch (error) {
    console.error("Error getting saved prompts:", error);
    return [];
  }
}

async function handleMessage(request, sender, sendResponse) {
  console.log("🚀 SERVICE WORKER RECEIVED MESSAGE:", request.action);
  try {
    if (!providerManager) {
      await initialize();
    }

    switch (request.action) {
      case "generatePrompt":
        const result = await promptEnhancer.enhanceAndGenerate(
          request.prompt,
          request.options || {}
        );
        summarizer.addToHistory(request.prompt, result.text || result.error);
        sendResponse({ success: true, data: result });
        break;

      case "summarizeAndStartNew":
        const summaryResult = await summarizer.summarizeAndStartNew(
          request.options || {}
        );
        sendResponse({ success: true, data: summaryResult });
        break;

      case "getHealthStatus":
        const health = healthTracker.getHealthStatus();
        console.log("Service worker: Health status", health);
        sendResponse({ success: true, data: health });
        break;

      case "getCapabilities":
        const capabilities = providerManager.getCapabilities();
        sendResponse({ success: true, data: capabilities });
        break;

      case "setProvider":
        providerManager.setProvider(request.provider);
        sendResponse({ success: true });
        break;

      case "analyzePromptQuality":
        const analysis = await promptEnhancer.analyzePromptQuality(
          request.prompt
        );
        sendResponse({ success: true, data: analysis });
        break;

      case "getConversationStats":
        const stats = {
          conversationLength:
            healthTracker.currentSession.requests.length ||
            summarizer.getConversationLength(),
          totalTokens:
            healthTracker.currentSession.totalTokens ||
            summarizer.getTotalTokens(),
        };
        console.log("Service worker: Conversation stats", stats);
        sendResponse({ success: true, data: stats });
        break;

      case "getSummaries":
        const summaries = await summarizer.getSummaries(request.limit || 10);
        sendResponse({ success: true, data: summaries });
        break;

      case "reinitialize":
        await initialize();
        sendResponse({ success: true });
        break;

      case "enhancePrompt":
        console.log(
          "🎨 Enhancing prompt:",
          request.prompt,
          "from hostname:",
          request.hostname
        );

        // Directly call providerManager with dynamic enhancement
        // Skip the template enhancement from promptEnhancer
        const enhancedResult = await providerManager.generatePrompt(
          request.prompt,
          {
            skipTemplateEnhancement: true,
            hostname: request.hostname,
          }
        );

        console.log("❤️ Enhanced prompt result:", enhancedResult);

        if (enhancedResult.error) {
          sendResponse({
            success: false,
            error: enhancedResult.error,
          });
        } else {
          sendResponse({
            success: true,
            enhancedPrompt: enhancedResult.text,
          });
        }
        break;

      case "summarizeSession":
        const sessionSummary = await summarizer.summarizeAndStartNew({
          createNewSession: false,
        });
        sendResponse({ success: true, summary: sessionSummary.summary });
        break;

      case "summarizeConversation":
        const summaryConversationResult = await providerManager.summarize(
          request.conversationText,
          {
            length: "medium",
            format: "plain-text",
            type: "key-points",
          }
        );
        sendResponse({
          success: true,
          summary:
            summaryConversationResult.text || "Could not generate summary",
        });
        break;

      case "savePrompt":
        const saved = await savePromptToStorage(
          request.prompt,
          request.timestamp
        );
        sendResponse({ success: true, saved });
        break;

      case "getSavedPrompts":
        const savedPrompts = await getSavedPrompts(request.limit || 50);
        sendResponse({ success: true, prompts: savedPrompts });
        break;

      case "openOptions":
        chrome.runtime.openOptionsPage();
        sendResponse({ success: true });
        break;

      case "getStorage":
        const getData = await chrome.storage.local.get(request.keys);
        sendResponse({ success: true, data: getData });
        break;

      case "setStorage":
        await chrome.storage.local.set(request.data);
        sendResponse({ success: true });
        break;

      case "trackBatchMessages":
        console.log(
          "Service worker: Tracking batch of",
          request.data.messages.length,
          "messages",
          "with model:",
          request.data.model,
          "pageSessionId:",
          request.data.pageSessionId
        );

        // Check if this is a new page session
        if (
          request.data.pageSessionId &&
          healthTracker.currentSession.pageSessionId !==
            request.data.pageSessionId
        ) {
          healthTracker.resetConversationTracking(request.data.pageSessionId);
        }

        request.data.messages.forEach((msgData) => {
          healthTracker.recordConversationMessage({
            ...msgData,
            hostname: request.data.hostname,
            model: request.data.model,
          });
        });

        sendResponse({ success: true });
        break;

      case "trackMessage":
        healthTracker.recordConversationMessage(request.data);
        sendResponse({ success: true });
        break;

      case "updateConversationStats":
        healthTracker.updateConversationStats(request.data);
        sendResponse({ success: true });
        break;

      default:
        sendResponse({ success: false, error: "Unknown action" });
    }
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}
