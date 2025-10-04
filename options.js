document.addEventListener("DOMContentLoaded", async () => {
  await loadSettings();
  await loadCapabilities();
  setupEventListeners();
});

function setupEventListeners() {
  document.getElementById("saveBtn").addEventListener("click", saveSettings);
  document.getElementById("clearDataBtn").addEventListener("click", clearData);
  document
    .getElementById("exportMetricsBtn")
    .addEventListener("click", exportMetrics);
  document
    .getElementById("viewPromptsBtn")
    .addEventListener("click", openSavedPrompts);
}

async function loadSettings() {
  const settings = await chrome.storage.sync.get([
    "selectedProvider",
    "googleApiKey",
    "anthropicApiKey",
    "openaiApiKey",
    "detectHallucinations",
    "selfConsistencyCheck",
    "crossProviderCheck",
    "nWay",
    "enhanceClarity",
    "requireCitations",
    "requireStructure",
  ]);

  document.getElementById("providerSelect").value =
    settings.selectedProvider || "chrome-builtin";
  document.getElementById("googleApiKey").value = settings.googleApiKey || "";
  document.getElementById("anthropicApiKey").value =
    settings.anthropicApiKey || "";
  document.getElementById("openaiApiKey").value = settings.openaiApiKey || "";
  document.getElementById("detectHallucinations").checked =
    settings.detectHallucinations !== false;
  document.getElementById("selfConsistencyCheck").checked =
    settings.selfConsistencyCheck || false;
  document.getElementById("crossProviderCheck").checked =
    settings.crossProviderCheck || false;
  document.getElementById("nWay").value = settings.nWay || 3;
  document.getElementById("enhanceClarity").checked =
    settings.enhanceClarity !== false;
  document.getElementById("requireCitations").checked =
    settings.requireCitations || false;
  document.getElementById("requireStructure").checked =
    settings.requireStructure || false;
}

async function loadCapabilities() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: "getCapabilities",
    });

    if (response.success) {
      displayCapabilities(response.data);
    }
  } catch (error) {
    console.error("Failed to load capabilities:", error);
  }
}

function displayCapabilities(capabilities) {
  const statusDiv = document.getElementById("capabilityStatus");

  let html = '<div class="capability-list">';

  if (capabilities.chromeBuiltin && capabilities.chromeBuiltin.available) {
    html += '<div class="capability-item available">';
    html += "<strong>✅ Chrome Built-in AI Available</strong><br>";
    if (capabilities.chromeBuiltin.prompt) {
      html += "<span>Prompt API: Available</span><br>";
    }
    if (capabilities.chromeBuiltin.summarization) {
      html += "<span>Summarization API: Available</span><br>";
    }
    html +=
      '<small style="color: #10b981; font-weight: 500;">No API keys needed! Fast, private, and free.</small>';
    html += "</div>";
  } else {
    html += '<div class="capability-item unavailable">';
    html += "<strong>Chrome Built-in AI Not Available</strong><br>";
    html +=
      "<span>Follow the setup instructions above to enable Chrome's built-in AI.</span><br>";
    html +=
      '<small style="color: #f59e0b;">Fallback providers will be used. Configure API keys below.</small>';
    html += "</div>";
  }

  html += '<div class="capability-item">';
  html += "<strong>🔌 Available Providers:</strong><br>";
  html += capabilities.availableProviders
    .map((p) => `<span>• ${p}</span>`)
    .join("<br>");
  html += "</div>";

  html += "</div>";

  statusDiv.innerHTML = html;
}

async function saveSettings() {
  const saveBtn = document.getElementById("saveBtn");
  const saveStatus = document.getElementById("saveStatus");

  // Debug: Check if elements exist
  console.log("Save button:", saveBtn);
  console.log("Save status:", saveStatus);

  if (!saveBtn || !saveStatus) {
    console.error("Required elements not found for saving");
    return;
  }

  saveBtn.disabled = true;
  saveBtn.innerHTML = "⏳ Saving...";

  const settings = {
    selectedProvider: document.getElementById("providerSelect").value,
    googleApiKey: document.getElementById("googleApiKey").value.trim(),
    anthropicApiKey: document.getElementById("anthropicApiKey").value.trim(),
    openaiApiKey: document.getElementById("openaiApiKey").value.trim(),
    detectHallucinations: document.getElementById("detectHallucinations")
      .checked,
    selfConsistencyCheck: document.getElementById("selfConsistencyCheck")
      .checked,
    crossProviderCheck: document.getElementById("crossProviderCheck").checked,
    nWay: parseInt(document.getElementById("nWay").value),
    enhanceClarity: document.getElementById("enhanceClarity").checked,
    requireCitations: document.getElementById("requireCitations").checked,
    requireStructure: document.getElementById("requireStructure").checked,
  };

  console.log("Settings to save:", settings);

  try {
    await chrome.storage.sync.set(settings);
    console.log("Settings saved to storage");

    const response = await chrome.runtime.sendMessage({
      action: "reinitialize",
    });
    console.log("Reinitialize response:", response);

    saveStatus.innerHTML = "✅ Settings saved successfully";
    saveStatus.className = "save-status success";

    setTimeout(() => {
      saveStatus.innerHTML = "";
    }, 3000);
  } catch (error) {
    console.error("Save error:", error);
    saveStatus.innerHTML = `❌ Error: ${error.message}`;
    saveStatus.className = "save-status error";
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = "Save Settings";
  }
}

async function clearData() {
  if (
    !confirm(
      "Are you sure you want to clear all stored data including metrics and summaries?"
    )
  ) {
    return;
  }

  try {
    await chrome.storage.local.clear();
    alert("All local data cleared successfully");
  } catch (error) {
    alert(`Error clearing data: ${error.message}`);
  }
}

async function exportMetrics() {
  try {
    const data = await chrome.storage.local.get(null);

    const metrics = Object.keys(data)
      .filter((key) => key.startsWith("metrics_"))
      .map((key) => data[key]);

    const summaries = data.summaries || [];

    const exportData = {
      metrics,
      summaries,
      exportDate: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `prompt-guide-metrics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    alert(`Error exporting metrics: ${error.message}`);
  }
}

function openSavedPrompts() {
  try {
    // Get the extension URL for saved_prompts.html
    const url = chrome.runtime.getURL("saved_prompts.html");
    // Open in a new tab
    chrome.tabs.create({ url: url });
  } catch (error) {
    console.error("Error opening saved prompts:", error);
    // Fallback: try to open with window.open
    try {
      window.open("saved_prompts.html", "_blank");
    } catch (fallbackError) {
      alert(
        "Could not open saved prompts page. Please check if the file exists."
      );
    }
  }
}
