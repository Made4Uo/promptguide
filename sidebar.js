const shadowRoot = window.__PROMPT_GUIDE_SHADOW_ROOT__;
const doc =
  document.querySelector("#prompt-guide-shadow-host").shadowRoot || shadowRoot;

let isDragging = false;
let currentX;
let currentY;
let initialX;
let initialY;
// Initialize offsets to default position (95svw, 20svh)
let xOffset = window.innerWidth * 0.95;
let yOffset = window.innerHeight * 0.2;
let updateInterval = null;
let contextValid = true;
let dragAnimationFrame = null;

const widget = doc.getElementById("healthWidget");
const widgetHeader = doc.querySelector(".widget-header");
const toggleBtn = doc.getElementById("toggleWidget");
const widgetContent = doc.getElementById("widgetContent");

// Set initial position immediately
if (widget) {
  const defaultX = window.innerWidth * 0.95; // 95% from left (95svw equivalent)
  const defaultY = window.innerHeight * 0.2; // 20% from top (20svh equivalent)
  widget.style.transform = `translate3d(${defaultX}px, ${defaultY}px, 0)`;
  widget.style.left = "0";
  widget.style.top = "0";
}

const pendingRequests = new Map();
let requestIdCounter = 0;

function sendMessageToBackground(payload) {
  return new Promise((resolve, reject) => {
    const requestId = ++requestIdCounter;

    pendingRequests.set(requestId, { resolve, reject });

    window.parent.postMessage(
      {
        source: "prompt-guide-sidebar",
        requestId: requestId,
        payload: payload,
      },
      "*"
    );

    setTimeout(() => {
      if (pendingRequests.has(requestId)) {
        pendingRequests.delete(requestId);
        reject(new Error("Request timeout"));
      }
    }, 10000);
  });
}

window.addEventListener("message", (event) => {
  if (event.data.source === "prompt-guide-content") {
    // Handle response with responseId
    if (event.data.responseId) {
      const pending = pendingRequests.get(event.data.responseId);
      if (pending) {
        pendingRequests.delete(event.data.responseId);
        pending.resolve(event.data.response);
      }
    }

    // Handle conversation change event
    if (event.data.type === "conversationChanged") {
      // Update metrics immediately when conversation changes
      updateMetrics();
    }
  }

  // Listen for prompt saved events from buttonInjector
  if (
    event.data.source === "prompt-guide-button" &&
    event.data.action === "promptSaved"
  ) {
    console.log("🔄 Prompt saved, refreshing prompts panel...");
    // Check if prompts panel is currently open
    const promptsPanel = doc.getElementById("promptsPanel");
    if (promptsPanel && promptsPanel.style.display === "flex") {
      // Refresh the prompts panel since it's currently open
      loadSavedPrompts();
    }
  }
});

function isExtensionContextValid() {
  return true;
}

// Helper function to get current tab ID
async function getCurrentTabId() {
  try {
    const tabInfoResponse = await sendMessageToBackground({
      action: "getCurrentTabInfo",
    });
    return tabInfoResponse?.data?.tabId;
  } catch (error) {
    console.log("Could not get tab ID:", error.message);
    return null;
  }
}

// Helper function to get tab-specific storage key
function getTabPositionKey(tabId) {
  return tabId ? `widgetPosition_tab_${tabId}` : "widgetPosition_default";
}

// Cleanup old localStorage entries (keep only last 50 tab positions)
function cleanupOldPositions() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("widgetPosition_tab_")) {
        const item = JSON.parse(localStorage.getItem(key) || "{}");
        keys.push({ key, timestamp: item.timestamp || 0 });
      }
    }

    // Sort by timestamp and remove oldest entries if we have more than 50
    keys.sort((a, b) => b.timestamp - a.timestamp);
    if (keys.length > 50) {
      const toRemove = keys.slice(50);
      toRemove.forEach(({ key }) => {
        localStorage.removeItem(key);
        console.log(`Cleaned up old position for key: ${key}`);
      });
    }
  } catch (e) {
    console.log("Could not cleanup old positions:", e.message);
  }
}

async function initialize() {
  await new Promise((resolve) => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", resolve);
    } else {
      resolve();
    }
  });

  await new Promise((resolve) => setTimeout(resolve, 200));

  // Cleanup old position data
  cleanupOldPositions();

  await loadPosition();
  setupDragAndDrop();
  setupToggle();
  setupButtons();
  startDataSync();

  // Listen for tab changes and reload position when tab becomes active
  document.addEventListener("visibilitychange", async () => {
    if (!document.hidden) {
      await loadPosition();
    }
  });
}

async function loadPosition() {
  try {
    const currentTabId = await getCurrentTabId();
    const positionKey = getTabPositionKey(currentTabId);

    // Try to get tab-specific position from localStorage first
    let savedPosition = null;
    try {
      const localStorageData = localStorage.getItem(positionKey);
      if (localStorageData) {
        savedPosition = JSON.parse(localStorageData);
      }
    } catch (e) {
      console.log("Could not read from localStorage:", e.message);
    }

    // If no localStorage data, fallback to extension storage
    if (!savedPosition) {
      const result = await sendMessageToBackground({
        action: "getStorage",
        keys: [positionKey],
      });

      if (result.success && result.data[positionKey]) {
        savedPosition = result.data[positionKey];
      }
    }

    if (
      savedPosition &&
      savedPosition.x !== undefined &&
      savedPosition.y !== undefined
    ) {
      const { x, y } = savedPosition;
      // Check if saved position is valid (not 0,0 which indicates an invalid state)
      if (x > 0 || y > 0) {
        widget.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        widget.style.left = "0";
        widget.style.top = "0";
        widget.style.right = "auto";
        xOffset = x;
        yOffset = y;
        console.log(`Loaded position for tab ${currentTabId}:`, { x, y });
        return;
      }
    }

    // No valid saved position, use default position (95svw, 20svh)
    const defaultX = window.innerWidth * 0.95;
    const defaultY = window.innerHeight * 0.2;
    widget.style.transform = `translate3d(${defaultX}px, ${defaultY}px, 0)`;
    widget.style.left = "0";
    widget.style.top = "0";
    widget.style.right = "auto";
    xOffset = defaultX;
    yOffset = defaultY;
  } catch (error) {
    console.log("Could not load position:", error.message);
    // Set default position on error (95svw, 20svh)
    const defaultX = window.innerWidth * 0.95;
    const defaultY = window.innerHeight * 0.2;
    widget.style.transform = `translate3d(${defaultX}px, ${defaultY}px, 0)`;
    widget.style.left = "0";
    widget.style.top = "0";
    widget.style.right = "auto";
    xOffset = defaultX;
    yOffset = defaultY;
  }
}

async function savePosition(x, y) {
  try {
    const currentTabId = await getCurrentTabId();
    const positionKey = getTabPositionKey(currentTabId);
    const positionData = { x, y, timestamp: Date.now() };

    // Save to localStorage for faster access
    try {
      localStorage.setItem(positionKey, JSON.stringify(positionData));
      console.log(
        `Saved position to localStorage for tab ${currentTabId}:`,
        positionData
      );
    } catch (e) {
      console.log("Could not save to localStorage:", e.message);
    }

    // Also save to extension storage as backup
    try {
      await sendMessageToBackground({
        action: "setStorage",
        data: { [positionKey]: positionData },
      });
      console.log(
        `Saved position to extension storage for tab ${currentTabId}:`,
        positionData
      );
    } catch (e) {
      console.log("Could not save to extension storage:", e.message);
    }
  } catch (error) {
    console.log("Could not save position:", error.message);
  }
}

function setupDragAndDrop() {
  if (widgetHeader) {
    widgetHeader.style.cursor = "move";
    widgetHeader.addEventListener("mousedown", dragStart);
    widgetHeader.addEventListener("touchstart", dragStart, { passive: false });
  }

  document.addEventListener("mousemove", drag);
  document.addEventListener("mouseup", dragEnd);
  document.addEventListener("touchmove", drag, { passive: false });
  document.addEventListener("touchend", dragEnd);
}

function dragStart(e) {
  if (e.target === toggleBtn || e.target.closest(".toggle-btn")) {
    return;
  }

  e.preventDefault();

  if (e.type === "touchstart") {
    initialX = e.touches[0].clientX - xOffset;
    initialY = e.touches[0].clientY - yOffset;
  } else {
    initialX = e.clientX - xOffset;
    initialY = e.clientY - yOffset;
  }

  isDragging = true;
  widget.style.cursor = "grabbing";
  widget.style.transition = "none";
  widget.style.userSelect = "none";
  widgetHeader.style.cursor = "grabbing";
}

function drag(e) {
  if (!isDragging) return;

  e.preventDefault();

  if (dragAnimationFrame) {
    cancelAnimationFrame(dragAnimationFrame);
  }

  dragAnimationFrame = requestAnimationFrame(() => {
    if (e.type === "touchmove") {
      currentX = e.touches[0].clientX - initialX;
      currentY = e.touches[0].clientY - initialY;
    } else {
      currentX = e.clientX - initialX;
      currentY = e.clientY - initialY;
    }

    const maxX = window.innerWidth - widget.offsetWidth;
    const maxY = window.innerHeight - widget.offsetHeight;

    // Edge snapping
    const snapThreshold = 20;

    // Snap to left edge
    if (currentX < snapThreshold) {
      xOffset = 0;
    }
    // Snap to right edge
    else if (currentX > maxX - snapThreshold) {
      xOffset = maxX;
    } else {
      xOffset = currentX;
    }

    // Snap to top edge
    if (currentY < snapThreshold) {
      yOffset = 0;
    }
    // Snap to bottom edge
    else if (currentY > maxY - snapThreshold) {
      yOffset = maxY;
    } else {
      yOffset = currentY;
    }

    // Ensure within bounds
    xOffset = Math.max(0, Math.min(xOffset, maxX));
    yOffset = Math.max(0, Math.min(yOffset, maxY));

    setTranslate(xOffset, yOffset, widget);
  });
}

function dragEnd(e) {
  if (!isDragging) return;

  isDragging = false;

  if (dragAnimationFrame) {
    cancelAnimationFrame(dragAnimationFrame);
    dragAnimationFrame = null;
  }

  // Add smooth transition for final position
  widget.style.transition = "transform 0.2s cubic-bezier(0.4, 0, 0.2, 1)";

  widget.style.cursor = "";
  widget.style.userSelect = "";
  widgetHeader.style.cursor = "move";

  // Remove transition after animation completes
  setTimeout(() => {
    if (widget) {
      widget.style.transition = "";
    }
  }, 200);

  savePosition(xOffset, yOffset);
}

function setTranslate(xPos, yPos, el) {
  el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
  el.style.left = "0";
  el.style.top = "0";
  el.style.right = "auto";
}

function setupToggle() {
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      widgetContent.classList.toggle("collapsed");
      toggleBtn.textContent = widgetContent.classList.contains("collapsed")
        ? "Show"
        : "Hide";
    });
  }
}

async function startDataSync() {
  updateMetrics();
  updateInterval = setInterval(updateMetrics, 2000);

  // Update immediately when tab becomes visible/active
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      updateMetrics();
    }
  });

  // Update when window gains focus
  window.addEventListener("focus", () => {
    updateMetrics();
  });
}

async function updateMetrics() {
  try {
    // First get the current active tab
    const tabInfoResponse = await sendMessageToBackground({
      action: "getCurrentTabInfo",
    });

    const currentTabId = tabInfoResponse?.data?.tabId;

    const healthResponse = await sendMessageToBackground({
      action: "getHealthStatus",
      tabId: currentTabId,
    });

    if (healthResponse && healthResponse.success) {
      updateHealthMeter(healthResponse.data);
      updateProviderInfo(healthResponse.data);
    }

    // Get tab-specific stats for the current tab
    const statsResponse = await sendMessageToBackground({
      action: "getConversationStats",
      tabId: currentTabId,
    });

    if (statsResponse && statsResponse.success) {
      updateSessionStats(statsResponse.data);

      // Show whether we have tab-specific or global stats
      const statsSource = statsResponse.data.isTabSpecific ? "Tab" : "Global";
      // console.log(`${statsSource} stats:`, statsResponse.data);
    }
  } catch (error) {
    console.error("Failed to update metrics:", error);
  }
}

function updateHealthMeter(healthData) {
  const { status, metrics, session, tokenUsage, hallucination } = healthData;

  let healthScore = 100;
  if (status === "degraded") healthScore = 70;
  if (status === "unhealthy") healthScore = 30;

  const healthMeter = doc.querySelector("#healthMeter");
  const healthScoreEl = doc.querySelector("#healthScore");

  if (!healthMeter || !healthScoreEl) {
    console.log(
      "Health meter elements not found. Widget element:",
      doc.getElementById("healthWidget")
    );
    // console.log("All elements with id:", doc.querySelectorAll("[id]"));
    return;
  }

  const circumference = 283;
  const offset = circumference - (healthScore / 100) * circumference;

  healthMeter.style.strokeDashoffset = offset;
  healthMeter.setAttribute("class", `meter-fill health-meter ${status}`);
  healthScoreEl.textContent = Math.round(healthScore);

  doc.getElementById("latencyValue").textContent = formatLatency(
    Math.round(metrics.avgLatency || 0)
  );

  doc.getElementById("errorRate").textContent = `${Math.round(
    (metrics.errorRate || 0) * 100
  )}%`;

  doc.getElementById("totalRequests").textContent = metrics.totalRequests || 0;

  if (tokenUsage) {
    updateTokenMeter(tokenUsage);
  }

  if (hallucination) {
    updateHallucinationMeter(hallucination);
  }
}

function formatLatency(value) {
  if (value < 1000) {
    // milliseconds under 1 second, keep as ms
    return `${value}ms`;
  }
  let seconds = value / 1000;
  if (seconds < 60) {
    // seconds under a minute
    return `${+seconds.toFixed(1)}s`;
  }
  let minutes = seconds / 60;
  return `${+minutes.toFixed(1)}m`;
}

function updateTokenMeter(tokenUsage) {
  const tokenMeter = doc.querySelector("#tokenMeter");
  const tokenPercentageEl = doc.querySelector("#tokenPercentage");

  if (!tokenMeter || !tokenPercentageEl) {
    return;
  }

  const circumference = 283;
  // Cap percentage at 100% and round to avoid decimals
  const percentage = Math.min(Math.round(tokenUsage.percentage || 0), 100);
  const offset = circumference - (percentage / 100) * circumference;

  tokenMeter.style.strokeDashoffset = offset;

  let statusClass = "";

  if (tokenUsage.status === "critical") {
    statusClass = "critical";
  } else if (tokenUsage.status === "warning") {
    statusClass = "warning";
  }

  tokenMeter.setAttribute("class", `meter-fill token-meter ${statusClass}`);
  tokenPercentageEl.textContent = percentage;
  doc.getElementById("tokensUsed").textContent = formatNumber(
    tokenUsage.usage || 0
  );
  doc.getElementById("tokenLimit").textContent = tokenUsage.limit
    ? formatNumber(tokenUsage.limit)
    : "--";
  doc.getElementById("tokensRemaining").textContent = tokenUsage.remaining
    ? formatNumber(tokenUsage.remaining)
    : "--";
}

function formatNumber(num) {
  // Ensure we're working with a number
  const numValue = Number(num);
  const absNum = Math.abs(numValue);

  // Handle large numbers (millions and thousands)
  let formattedValue;
  if (absNum >= 1000000) {
    formattedValue = Math.round(absNum / 1000000) + "M";
  } else if (absNum >= 1000) {
    formattedValue = Math.round(absNum / 1000) + "K";
  } else {
    formattedValue = Math.round(absNum).toString();
  }

  // Add negative sign if the original number was negative
  return numValue < 0 ? "-" + formattedValue : formattedValue;
}

function updateHallucinationMeter(hallucinationData) {
  const hallucinationScore = doc.querySelector("#hallucinationScore");
  const confidenceValue = doc.querySelector("#confidenceValue");
  const flagsCount = doc.querySelector("#flagsCount");
  const hallucinationStatusEl = doc.querySelector("#hallucinationStatus");

  if (!hallucinationScore) {
    return;
  }

  if (!hallucinationData || !hallucinationData.overallScore) {
    hallucinationScore.textContent = "0";
    if (confidenceValue) confidenceValue.textContent = "--";
    if (flagsCount) flagsCount.textContent = "0";
    return;
  }

  const score = Math.round(hallucinationData.overallScore * 100);

  const risk = 100 - score;

  const hallucinationMeter = doc.getElementById("hallucinationMeter");
  const hallucinationScoreEl = hallucinationScore;

  if (!hallucinationMeter) return;

  const circumference = 283;
  const offset = circumference - (risk / 100) * circumference;

  hallucinationMeter.style.strokeDashoffset = offset;

  let statusClass = "";
  let statusText = "Low Risk";

  if (risk > 50) {
    statusClass = "danger";
    statusText = "High Risk";
  } else if (risk > 30) {
    statusClass = "warning";
    statusText = "Medium Risk";
  }

  hallucinationMeter.setAttribute(
    "class",
    `meter-fill hallucination-meter ${statusClass}`
  );
  hallucinationScoreEl.textContent = risk;

  if (hallucinationStatusEl) {
    hallucinationStatusEl.textContent = statusText;
    hallucinationStatusEl.className = `meter-status ${
      statusClass === "danger"
        ? "unhealthy"
        : statusClass === "warning"
        ? "degraded"
        : "healthy"
    }`;
  }

  if (confidenceValue) {
    confidenceValue.textContent = `${Math.round(score)}%`;
  }
  if (flagsCount) {
    flagsCount.textContent = hallucinationData.flags?.length || 0;
  }
}

function updateSessionStats(stats) {
  const sessionMessages = doc.getElementById("sessionMessages");
  const sessionTokens = doc.getElementById("sessionTokens");

  if (sessionMessages) {
    const oldValue = parseInt(sessionMessages.textContent) || 0;
    const newValue = stats.conversationLength || 0;

    sessionMessages.textContent = newValue;

    // Add pulsating effect if value changed
    if (oldValue !== newValue && newValue > 0) {
      addPulseEffect(sessionMessages);
    }
  }

  if (sessionTokens) {
    const oldValue = parseInt(sessionTokens.textContent) || 0;
    const newValue = Math.round(stats.totalTokens) || 0;

    sessionTokens.textContent = newValue;

    // Add pulsating effect if value changed
    if (oldValue !== newValue && newValue > 0) {
      addPulseEffect(sessionTokens);
    }
  }
}

function addPulseEffect(element) {
  // Remove any existing pulse class
  element.classList.remove("pulse-update");

  // Force reflow to restart animation
  element.offsetHeight;

  // Add pulse effect
  element.classList.add("pulse-update");

  // Remove the class after animation completes
  setTimeout(() => {
    element.classList.remove("pulse-update");
  }, 1000);
}

function updateProviderInfo(healthData) {
  const sessionProvider = doc.getElementById("sessionProvider");
  if (!sessionProvider) return;

  const provider = healthData.session?.provider || "--";
  const model = healthData.session?.model || "";

  let displayText = provider === "chrome-builtin" ? "Chrome AI" : provider;
  if (model && model !== provider) {
    displayText = model;
  }

  sessionProvider.textContent = displayText;
}

if (typeof chrome !== "undefined" && chrome.storage) {
  try {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === "local" && changes.currentSessionMetrics) {
        updateMetrics();
      }
    });
  } catch (error) {
    console.log("Could not setup storage listener:", error.message);
  }
}

if (widget) {
  widget.addEventListener("updateHallucination", (event) => {
    updateHallucinationMeter(event.detail);
  });
}

window.addEventListener("message", (event) => {
  if (event.data.type === "updateHallucination") {
    updateHallucinationMeter(event.data.data);
  }
});

function setupButtons() {
  const promptsBtn = doc.getElementById("promptsBtn");
  const settingsBtn = doc.getElementById("settingsBtn");
  const promptsPanel = doc.getElementById("promptsPanel");
  const closePromptsPanel = doc.getElementById("closePromptsPanel");

  if (promptsBtn && promptsPanel) {
    promptsBtn.addEventListener("click", async () => {
      promptsPanel.style.display = "flex";
      await loadSavedPrompts();
    });
  }

  if (closePromptsPanel && promptsPanel) {
    closePromptsPanel.addEventListener("click", () => {
      promptsPanel.style.display = "none";
    });
  }

  if (settingsBtn) {
    settingsBtn.addEventListener("click", async () => {
      try {
        await sendMessageToBackground({ action: "openOptions" });
      } catch (error) {
        console.error("Error opening options:", error);
      }
    });
  }
}

async function loadSavedPrompts() {
  const promptsPanelContent = doc.getElementById("promptsPanelContent");
  if (!promptsPanelContent) return;

  try {
    const response = await sendMessageToBackground({
      action: "getSavedPrompts",
      limit: 50,
    });

    if (response.success && response.prompts.length > 0) {
      displayPrompts(response.prompts);
    } else {
      // Clear content first
      promptsPanelContent.textContent = "";

      // Create empty state elements safely
      const emptyDiv = document.createElement("div");
      emptyDiv.className = "empty-prompts";

      const title = document.createElement("h3");
      title.textContent = "No saved prompts yet";

      const description = document.createElement("p");
      description.textContent = "Prompts you save will appear here";

      emptyDiv.appendChild(title);
      emptyDiv.appendChild(description);
      promptsPanelContent.appendChild(emptyDiv);
    }
  } catch (error) {
    console.error("Error loading prompts:", error);

    // Clear content first
    promptsPanelContent.textContent = "";

    // Create error state elements safely
    const errorDiv = document.createElement("div");
    errorDiv.className = "empty-prompts";

    const title = document.createElement("h3");
    title.textContent = "Error loading prompts";

    const description = document.createElement("p");
    description.textContent = error.message;

    errorDiv.appendChild(title);
    errorDiv.appendChild(description);
    promptsPanelContent.appendChild(errorDiv);
  }
}

function displayPrompts(prompts) {
  const promptsPanelContent = doc.getElementById("promptsPanelContent");
  if (!promptsPanelContent) return;

  promptsPanelContent.textContent = "";

  prompts.forEach((prompt) => {
    const promptItem = document.createElement("div");
    promptItem.className = "prompt-item";
    promptItem.setAttribute("data-id", prompt.id);

    const promptDate = document.createElement("div");
    promptDate.className = "prompt-date";
    promptDate.textContent = prompt.date;

    const promptText = document.createElement("div");
    promptText.className = "prompt-text";
    promptText.textContent = prompt.prompt;

    const promptActions = document.createElement("div");
    promptActions.className = "prompt-actions";

    const copyBtn = document.createElement("button");
    copyBtn.className = "prompt-action-btn copy";
    copyBtn.setAttribute("data-id", prompt.id);
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", () =>
      copyPromptToClipboard(prompt.id, prompts)
    );

    const useBtn = document.createElement("button");
    useBtn.className = "prompt-action-btn use";
    useBtn.setAttribute("data-id", prompt.id);
    useBtn.textContent = "Use";
    useBtn.addEventListener("click", () => usePrompt(prompt.id, prompts));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "prompt-action-btn delete";
    deleteBtn.setAttribute("data-id", prompt.id);
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deletePrompt(prompt.id));

    const promptInfo = document.createElement("div");
    promptInfo.className = "prompt-info";

    promptActions.appendChild(copyBtn);
    promptActions.appendChild(useBtn);
    promptActions.appendChild(deleteBtn);

    promptInfo.appendChild(promptDate);
    promptInfo.appendChild(promptActions);
    promptItem.appendChild(promptText);
    promptItem.appendChild(promptInfo);

    promptsPanelContent.appendChild(promptItem);
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

async function usePrompt(id, prompts) {
  const prompt = prompts.find((p) => p.id == id);
  if (!prompt) return;

  try {
    const injected = await injectPromptToPage(prompt.prompt);

    if (injected) {
      showToast("✅ Prompt injected!");
      const promptsPanel = doc.getElementById("promptsPanel");
      if (promptsPanel) {
        promptsPanel.style.display = "none";
      }
    } else {
      await navigator.clipboard.writeText(prompt.prompt);
      showToast("✅ Copied to clipboard!");
    }
  } catch (error) {
    console.error("Error using prompt:", error);
    showToast("❌ Failed to use prompt", "error");
  }
}

async function injectPromptToPage(promptText) {
  const textareaSelectors = [
    // Gemini-specific selectors first
    "rich-textarea .ql-editor.textarea",
    ".ql-editor.textarea",
    '[contenteditable="true"].ProseMirror',
    // Other selectors
    "#ask-input",
    'textarea[placeholder*="prompt"]',
    'textarea[placeholder*="message"]',
    'textarea[placeholder*="ask"]',
    'textarea[placeholder*="type"]',
    'textarea[placeholder*="Enter"]',
    "textarea",
    '[contenteditable="true"]',
    'input[type="text"]',
  ];

  for (const selector of textareaSelectors) {
    const element = document.querySelector(selector);
    if (element && element.offsetParent !== null) {
      if (element.tagName === "TEXTAREA" || element.tagName === "INPUT") {
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype,
          "value"
        ).set;
        nativeInputValueSetter.call(element, promptText);

        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
        element.focus();
      } else if (element.contentEditable === "true") {
        // Special handling for Gemini's rich-textarea editor
        if (
          element.classList.contains("ql-editor") ||
          element.closest("rich-textarea")
        ) {
          console.log("🎯 Injecting into Gemini rich-textarea editor");

          try {
            // Focus the editor first
            element.focus();
            await new Promise((resolve) => setTimeout(resolve, 100));

            // Clear existing content safely (avoid Trusted Types issues)
            while (element.firstChild) {
              element.removeChild(element.firstChild);
            }
            await new Promise((resolve) => setTimeout(resolve, 50));

            // Insert the new text using DOM methods instead of innerHTML
            const textNode = document.createTextNode(promptText);
            element.appendChild(textNode);

            // Trigger Quill editor events
            element.dispatchEvent(new Event("focus", { bubbles: true }));
            element.dispatchEvent(
              new InputEvent("input", {
                bubbles: true,
                cancelable: true,
                inputType: "insertText",
                data: promptText,
              })
            );
            element.dispatchEvent(new Event("change", { bubbles: true }));

            // Move cursor to end
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(element);
            range.collapse(false);
            selection.removeAllRanges();
            selection.addRange(range);

            console.log("✅ Successfully injected into Gemini editor");
          } catch (trustedTypesError) {
            console.log(
              "⚠️ Trusted Types blocking direct injection, trying clipboard method..."
            );

            // Fallback: Use clipboard API and paste event
            try {
              element.focus();
              await new Promise((resolve) => setTimeout(resolve, 100));

              // Select all existing content
              const selection = window.getSelection();
              const range = document.createRange();
              range.selectNodeContents(element);
              selection.removeAllRanges();
              selection.addRange(range);

              // Use clipboard API to paste
              await navigator.clipboard.writeText(promptText);

              // Trigger paste event
              const pasteEvent = new ClipboardEvent("paste", {
                bubbles: true,
                cancelable: true,
                clipboardData: new DataTransfer(),
              });
              pasteEvent.clipboardData.setData("text/plain", promptText);

              element.dispatchEvent(pasteEvent);

              // If paste event doesn't work, use execCommand as last resort
              if (element.textContent !== promptText) {
                document.execCommand("paste");
              }

              console.log("✅ Successfully injected via clipboard method");
            } catch (clipboardError) {
              console.log(
                "❌ All injection methods failed, copying to clipboard instead"
              );
              await navigator.clipboard.writeText(promptText);
              throw new Error("Copied to clipboard - please paste manually");
            }
          }
        }
        // Special handling for Lexical editor (Perplexity)
        else if (
          element.id === "ask-input" ||
          element.getAttribute("data-lexical-editor") === "true" ||
          element.classList.contains("ProseMirror")
        ) {
          // Focus to activate the editor
          element.focus();

          // Small delay to ensure focus is complete
          await new Promise((resolve) => setTimeout(resolve, 50));

          // Select all existing content
          const sel = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(element);
          await new Promise((resolve) => setTimeout(resolve, 50));
          sel.removeAllRanges();
          sel.addRange(range);

          await new Promise((resolve) => setTimeout(resolve, 50));

          const dataTransfer = new DataTransfer();
          dataTransfer.setData("text/plain", promptText);

          await new Promise((resolve) => setTimeout(resolve, 50));

          const pasteEvent = new ClipboardEvent("paste", {
            clipboardData: dataTransfer,
            bubbles: true,
            cancelable: true,
          });
          await new Promise((resolve) => setTimeout(resolve, 50));

          element.dispatchEvent(pasteEvent);
        } else {
          element.focus();

          // Select entire content
          const sel = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(element);
          sel.removeAllRanges();
          sel.addRange(range);

          // Remove ALL children (including <br> & <p>)
          while (element.firstChild) {
            element.removeChild(element.firstChild);
          }

          // Insert new text node
          const textNode = document.createTextNode(promptText);
          element.appendChild(textNode);

          // Dispatch proper events for Lexical to detect change
          element.dispatchEvent(
            new InputEvent("beforeinput", {
              bubbles: true,
              cancelable: true,
              inputType: "insertFromPaste",
              data: promptText,
            })
          );

          element.dispatchEvent(
            new InputEvent("input", {
              bubbles: true,
              cancelable: true,
              inputType: "insertFromPaste",
              data: promptText,
            })
          );
        }
      }

      if (element.scrollIntoView) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      return true;
    }
  }

  return false;
}

async function copyPromptToClipboard(id, prompts) {
  const prompt = prompts.find((p) => p.id == id);
  if (!prompt) return;

  try {
    await navigator.clipboard.writeText(prompt.prompt);
    showToast("✅ Copied to clipboard!");
  } catch (error) {
    console.error("Error copying:", error);
    showToast("❌ Failed to copy", "error");
  }
}

async function deletePrompt(id) {
  if (!confirm("Delete this prompt?")) return;

  try {
    const result = await sendMessageToBackground({
      action: "getStorage",
      keys: ["savedPrompts"],
    });

    const savedPrompts = result.data?.savedPrompts || [];
    const filtered = savedPrompts.filter((p) => p.id != id);

    await sendMessageToBackground({
      action: "setStorage",
      data: { savedPrompts: filtered },
    });

    await loadSavedPrompts();
    showToast("✅ Prompt deleted");
  } catch (error) {
    console.error("Error deleting:", error);
    showToast("❌ Failed to delete", "error");
  }
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 20px;
    background: ${type === "error" ? "#dc2626" : "#10b981"};
    color: white;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 10000000;
    font-size: 13px;
    font-weight: 500;
    animation: slideIn 0.3s ease;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "slideIn 0.3s ease reverse";
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

initialize();
// document.addEventListener("DOMContentLoaded", initialize);
