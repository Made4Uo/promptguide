const shadowRoot = window.__PROMPT_GUIDE_SHADOW_ROOT__;
const doc =
  document.querySelector("#prompt-guide-shadow-host").shadowRoot || shadowRoot;

let isDragging = false;
let currentX;
let currentY;
let initialX;
let initialY;
let xOffset = 0;
let yOffset = 0;
let updateInterval = null;
let contextValid = true;

const widget = doc.getElementById("healthWidget");
const widgetHeader = doc.querySelector(".widget-header");
const toggleBtn = doc.getElementById("toggleWidget");
const widgetContent = doc.getElementById("widgetContent");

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
  if (event.data.source === "prompt-guide-content" && event.data.responseId) {
    const pending = pendingRequests.get(event.data.responseId);
    if (pending) {
      pendingRequests.delete(event.data.responseId);
      pending.resolve(event.data.response);
    }
  }
});

function isExtensionContextValid() {
  return true;
}

async function initialize() {
  console.log("Initializing sidebar...");
  console.log("Document:", doc);

  await new Promise((resolve) => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", resolve);
    } else {
      resolve();
    }
  });

  await new Promise((resolve) => setTimeout(resolve, 200));

  console.log("After delay - Widget:", doc.getElementById("healthWidget"));
  console.log("After delay - healthMeter:", doc.getElementById("healthMeter"));

  await loadPosition();
  setupDragAndDrop();
  setupToggle();
  setupButtons();
  startDataSync();
}

async function loadPosition() {
  try {
    const result = await sendMessageToBackground({
      action: "getStorage",
      keys: ["widgetPosition"],
    });

    if (result.success && result.data.widgetPosition) {
      const { x, y } = result.data.widgetPosition;
      widget.style.left = `${x}px`;
      widget.style.top = `${y}px`;
      widget.style.right = "auto";
      xOffset = x;
      yOffset = y;
    }
  } catch (error) {
    console.log("Could not load position:", error.message);
  }
}

async function savePosition(x, y) {
  try {
    await sendMessageToBackground({
      action: "setStorage",
      data: { widgetPosition: { x, y } },
    });
  } catch (error) {
    console.log("Could not save position:", error.message);
  }
}

function setupDragAndDrop() {
  if (widgetHeader) widgetHeader.addEventListener("mousedown", dragStart);
  document.addEventListener("mousemove", drag);
  document.addEventListener("mouseup", dragEnd);

  if (widgetHeader) widgetHeader.addEventListener("touchstart", dragStart);
  document.addEventListener("touchmove", drag);
  document.addEventListener("touchend", dragEnd);
}

function dragStart(e) {
  if (e.target === toggleBtn || e.target.closest(".toggle-btn")) {
    return;
  }

  if (e.type === "touchstart") {
    initialX = e.touches[0].clientX - xOffset;
    initialY = e.touches[0].clientY - yOffset;
  } else {
    initialX = e.clientX - xOffset;
    initialY = e.clientY - yOffset;
  }

  isDragging = true;
  widget.style.cursor = "grabbing";
}

function drag(e) {
  if (isDragging) {
    e.preventDefault();

    if (e.type === "touchmove") {
      currentX = e.touches[0].clientX - initialX;
      currentY = e.touches[0].clientY - initialY;
    } else {
      currentX = e.clientX - initialX;
      currentY = e.clientY - initialY;
    }

    xOffset = currentX;
    yOffset = currentY;

    const maxX = window.innerWidth - widget.offsetWidth;
    const maxY = window.innerHeight - widget.offsetHeight;

    xOffset = Math.max(0, Math.min(xOffset, maxX));
    yOffset = Math.max(0, Math.min(yOffset, maxY));

    setTranslate(xOffset, yOffset, widget);
  }
}

function dragEnd(e) {
  if (isDragging) {
    isDragging = false;
    widget.style.cursor = "move";

    savePosition(xOffset, yOffset);
  }
}

function setTranslate(xPos, yPos, el) {
  el.style.left = `${xPos}px`;
  el.style.top = `${yPos}px`;
  el.style.right = "auto";
}

function setupToggle() {
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      widgetContent.classList.toggle("collapsed");
      toggleBtn.textContent = widgetContent.classList.contains("collapsed")
        ? "+"
        : "−";
    });
  }
}

async function startDataSync() {
  updateMetrics();
  updateInterval = setInterval(updateMetrics, 2000);
}

async function updateMetrics() {
  try {
    const healthResponse = await sendMessageToBackground({
      action: "getHealthStatus",
    });

    if (healthResponse && healthResponse.success) {
      updateHealthMeter(healthResponse.data);
      updateProviderInfo(healthResponse.data);
    }

    const statsResponse = await sendMessageToBackground({
      action: "getConversationStats",
    });

    if (statsResponse && statsResponse.success) {
      updateSessionStats(statsResponse.data);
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
  const percentage = tokenUsage.percentage || 0;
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
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M";
  } else if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K";
  }
  return num.toString();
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

  if (sessionMessages)
    sessionMessages.textContent = stats.conversationLength || 0;
  if (sessionTokens) sessionTokens.textContent = stats.totalTokens || 0;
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
      promptsPanelContent.innerHTML = `
        <div class="empty-prompts">
          <h3>No saved prompts yet</h3>
          <p>Prompts you save will appear here</p>
        </div>
      `;
    }
  } catch (error) {
    console.error("Error loading prompts:", error);
    promptsPanelContent.innerHTML = `
      <div class="empty-prompts">
        <h3>Error loading prompts</h3>
        <p>${error.message}</p>
      </div>
    `;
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
        // Special handling for Lexical editor (Perplexity)
        if (
          element.id === "ask-input" ||
          element.getAttribute("data-lexical-editor") === "true"
        ) {
          console.log(
            "📝 Detected Lexical editor in sidebar, using native clipboard"
          );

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

          // Use native Clipboard API
          // try {
          //   // Write to clipboard
          //   await navigator.clipboard.writeText(promptText);

          //   // Wait for clipboard
          //   await new Promise((resolve) => setTimeout(resolve, 20));

          //   // Create paste event with clipboardData
          //   const pasteEvent = new ClipboardEvent("paste", {
          //     bubbles: true,
          //     cancelable: true,
          //     clipboardData: new DataTransfer(),
          //   });

          //   // Set clipboardData manually
          //   Object.defineProperty(pasteEvent, "clipboardData", {
          //     value: {
          //       getData: (type) => (type === "text/plain" ? promptText : ""),
          //       types: ["text/plain"],
          //       items: [],
          //     },
          //   });

          //   element.dispatchEvent(pasteEvent);
          // } catch (err) {
          //   console.warn("Clipboard API failed, trying execCommand:", err);
          //   document.execCommand("insertText", false, promptText);
          // }

          await new Promise((resolve) => setTimeout(resolve, 50));
          // Use paste event for both clearing and inserting
          // Lexical handles paste events more reliably than execCommand
          const dataTransfer = new DataTransfer();
          // dataTransfer.setData("text/html", value);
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
          // element.focus();
          // const sel = window.getSelection();
          // const range = document.createRange();
          // range.selectNodeContents(element);
          // sel.removeAllRanges();
          // sel.addRange(range);
          // range.deleteContents();
          // // await new Promise((resolve) => setTimeout(resolve, 50));
          // // document.execCommand("delete", false, null);
          // element.dispatchEvent(
          //   new InputEvent("beforeinput", {
          //     inputType: "deleteContentBackward",
          //     bubbles: true,
          //   })
          // );
          // element.dispatchEvent(
          //   new InputEvent("input", {
          //     bubbles: true,
          //     cancelable: true,
          //     inputType: "insertText",
          //     data: promptText,
          //   })
          // );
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
