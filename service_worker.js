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

// Per-tab conversation stats
const tabStats = new Map();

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

// Clean up tab stats when tabs are closed
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabStats.has(tabId)) {
    tabStats.delete(tabId);
    console.log("Cleaned up stats for closed tab:", tabId);
  }

  // Also clean up conversation history for the closed tab
  if (summarizer && summarizer.clearTabHistory(tabId)) {
    console.log("Cleaned up conversation history for closed tab:", tabId);
  }
});

// Track when user switches tabs
chrome.tabs.onActivated.addListener((activeInfo) => {
  console.log("Tab activated:", activeInfo.tabId);
  // The sidebar will automatically query for the new active tab's stats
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
  console.log("🚀 SERVICE WORKER RECEIVED MESSAGE:", request.action, {
    hasTabId: !!sender.tab?.id,
    fromUrl: request.fromUrl,
    requestTabId: request.tabId,
  });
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
        const generatorTabId = sender?.tab?.id || request.tabId;
        summarizer.addToHistory(
          request.prompt,
          result.text || result.error,
          generatorTabId
        );
        sendResponse({ success: true, data: result });
        break;

      case "summarizeAndStartNew":
        const summaryTabId = sender?.tab?.id || request.tabId;
        const summaryResult = await summarizer.summarizeAndStartNew({
          ...(request.options || {}),
          tabId: summaryTabId,
        });
        sendResponse({ success: true, data: summaryResult });
        break;

      case "getHealthStatus":
        const health = healthTracker.getHealthStatus();

        // If we have tab-specific data, enhance the health data with it
        const healthTabId = request.tabId || sender.tab?.id;
        if (healthTabId && tabStats.has(healthTabId)) {
          const tabData = tabStats.get(healthTabId);
          // Override session provider with tab-specific info if available
          health.session = health.session || {};
          health.session.provider =
            tabData.provider || tabData.hostname || "--";
          health.session.model = tabData.model || "--";
          health.session.tabId = healthTabId;
        } else {
          // No tab data, show placeholder
          health.session = health.session || {};
          health.session.provider = "--";
          health.session.model = "--";
        }

        console.log(
          "Service worker: Health status for tab",
          healthTabId,
          health
        );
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

      case "getCurrentTabInfo":
        // Try to find the tab by URL if we have it
        if (request.fromUrl) {
          chrome.tabs.query({ url: request.fromUrl }, (tabs) => {
            if (tabs && tabs.length > 0) {
              // Find the active tab or the first matching tab
              const activeTab = tabs.find((tab) => tab.active) || tabs[0];
              sendResponse({
                success: true,
                data: {
                  tabId: activeTab.id,
                  url: activeTab.url,
                  title: activeTab.title,
                },
              });
            } else {
              // Fallback to active tab
              chrome.tabs.query(
                { active: true, currentWindow: true },
                (fallbackTabs) => {
                  if (fallbackTabs && fallbackTabs[0]) {
                    sendResponse({
                      success: true,
                      data: {
                        tabId: fallbackTabs[0].id,
                        url: fallbackTabs[0].url,
                        title: fallbackTabs[0].title,
                      },
                    });
                  } else {
                    sendResponse({
                      success: false,
                      error: "No active tab found",
                    });
                  }
                }
              );
            }
          });
        } else {
          // Original fallback
          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs && tabs[0]) {
              sendResponse({
                success: true,
                data: {
                  tabId: tabs[0].id,
                  url: tabs[0].url,
                  title: tabs[0].title,
                },
              });
            } else {
              sendResponse({ success: false, error: "No active tab found" });
            }
          });
        }
        return true; // Keep the message channel open for async response

      case "getConversationStats":
        // Get tab-specific stats if available
        const requestTabId = request.tabId || sender.tab?.id;

        // If we have a specific tab ID, use it
        if (requestTabId) {
          let stats;
          if (tabStats.has(requestTabId)) {
            const tabData = tabStats.get(requestTabId);
            stats = {
              conversationLength: tabData.messageCount,
              totalTokens: tabData.estimatedTokens,
              hostname: tabData.hostname,
              provider: tabData.provider,
              model: tabData.model,
              isTabSpecific: true,
              tabId: requestTabId,
            };
          } else {
            // Return zero stats for tabs with no data yet
            stats = {
              conversationLength: 0,
              totalTokens: 0,
              isTabSpecific: true,
              tabId: requestTabId,
            };
          }
          console.log("Service worker: Tab stats for", requestTabId, stats);
          sendResponse({ success: true, data: stats });
        } else if (request.fromUrl) {
          // Try to find tab by URL
          chrome.tabs.query({ url: request.fromUrl }, (tabs) => {
            let stats;
            if (tabs && tabs.length > 0) {
              const tab = tabs.find((t) => t.active) || tabs[0];
              if (tabStats.has(tab.id)) {
                const tabData = tabStats.get(tab.id);
                stats = {
                  conversationLength: tabData.messageCount,
                  totalTokens: tabData.estimatedTokens,
                  hostname: tabData.hostname,
                  provider: tabData.provider,
                  model: tabData.model,
                  isTabSpecific: true,
                  tabId: tab.id,
                };
              } else {
                stats = {
                  conversationLength: 0,
                  totalTokens: 0,
                  isTabSpecific: true,
                  tabId: tab.id,
                };
              }
            } else {
              // Fallback to global stats
              stats = {
                conversationLength:
                  healthTracker.currentSession.requests.length ||
                  summarizer.getConversationLength(requestTabId),
                totalTokens:
                  healthTracker.currentSession.totalTokens ||
                  summarizer.getTotalTokens(requestTabId),
                isTabSpecific: false,
              };
            }
            console.log(
              "Service worker: Stats for URL",
              request.fromUrl,
              stats
            );
            sendResponse({ success: true, data: stats });
          });
          return true;
        } else {
          // No tab ID or URL, fallback to global stats
          const stats = {
            conversationLength:
              healthTracker.currentSession.requests.length ||
              summarizer.getConversationLength(null),
            totalTokens:
              healthTracker.currentSession.totalTokens ||
              summarizer.getTotalTokens(null),
            isTabSpecific: false,
          };
          console.log("Service worker: Fallback to global stats", stats);
          sendResponse({ success: true, data: stats });
        }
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
        const sessionTabId = sender?.tab?.id || request.tabId;
        const sessionSummary = await summarizer.summarizeAndStartNew({
          createNewSession: false,
          tabId: sessionTabId,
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

        console.log("Conversation summary result:", summaryConversationResult);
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
        // Store stats per tab - try to get tab ID from sender or by URL
        let tabId = sender.tab?.id;
        console.log(
          "UpdateConversationStats - Initial Tab ID:",
          tabId,
          "Data:",
          request.data
        );

        // If no tab ID from sender, try to find it by URL
        if (!tabId && (request.data.url || request.fromUrl)) {
          const targetUrl = request.data.url || request.fromUrl;
          // We need to make this synchronous or store by URL instead
          // For now, let's store by URL as a key when tab ID is not available
          tabId = `url_${targetUrl}`;
          console.log("Using URL-based key instead of tab ID:", tabId);
        }

        if (tabId) {
          // Determine provider from hostname
          let hostname = request.data.hostname || request.fromHostname || "";
          let provider = hostname;
          let model = "";

          if (
            hostname.includes("chatgpt.com") ||
            hostname.includes("chat.openai.com")
          ) {
            provider = "OpenAI";
            model = "ChatGPT";
          } else if (hostname.includes("claude.ai")) {
            provider = "Anthropic";
            model = "Claude";
          } else if (hostname.includes("gemini.google.com")) {
            provider = "Google";
            model = "Gemini";
          } else if (hostname.includes("perplexity.ai")) {
            provider = "Perplexity";
            model = "Perplexity";
          } else if (hostname.includes("copilot.microsoft.com")) {
            provider = "Microsoft";
            model = "Copilot";
          } else if (hostname.includes("poe.com")) {
            provider = "Poe";
            model = "Poe";
          }

          const statsData = {
            messageCount: request.data.messageCount || 0,
            estimatedTokens: request.data.estimatedTokens || 0,
            hostname: hostname,
            url: request.data.url || request.fromUrl || sender.url,
            provider: provider,
            model: model,
            pageSessionId: request.data.pageSessionId,
            lastUpdated: Date.now(),
          };

          console.log("Storing tab stats:", tabId, statsData);
          tabStats.set(tabId, statsData);
        } else {
          console.log("No tab ID available for stats update");
        }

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
