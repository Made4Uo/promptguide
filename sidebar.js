let isDragging = false;
let currentX;
let currentY;
let initialX;
let initialY;
let xOffset = 0;
let yOffset = 0;
let updateInterval = null;
let contextValid = true;

const widget = document.getElementById("healthWidget");
const widgetHeader = document.querySelector(".widget-header");
const toggleBtn = document.getElementById("toggleWidget");
const widgetContent = document.getElementById("widgetContent");

function isExtensionContextValid() {
  try {
    return chrome && chrome.runtime && chrome.runtime.id;
  } catch (e) {
    return false;
  }
}

async function initialize() {
  await loadPosition();
  setupDragAndDrop();
  setupToggle();
  startDataSync();
}

async function loadPosition() {
  if (!isExtensionContextValid()) return;

  try {
    const result = await chrome.storage.local.get(["widgetPosition"]);
    if (result.widgetPosition) {
      const { x, y } = result.widgetPosition;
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
  if (!isExtensionContextValid()) return;

  try {
    await chrome.storage.local.set({
      widgetPosition: { x, y },
    });
  } catch (error) {
    console.log("Could not save position:", error.message);
  }
}

function setupDragAndDrop() {
  widgetHeader.addEventListener("mousedown", dragStart);
  document.addEventListener("mousemove", drag);
  document.addEventListener("mouseup", dragEnd);

  widgetHeader.addEventListener("touchstart", dragStart);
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
  toggleBtn.addEventListener("click", () => {
    widgetContent.classList.toggle("collapsed");
    toggleBtn.textContent = widgetContent.classList.contains("collapsed")
      ? "+"
      : "−";
  });
}

async function startDataSync() {
  updateMetrics();
  updateInterval = setInterval(updateMetrics, 2000);
}

async function updateMetrics() {
  if (!isExtensionContextValid()) {
    if (contextValid) {
      console.log("Extension context invalidated, stopping updates");
      contextValid = false;
      if (updateInterval) {
        clearInterval(updateInterval);
        updateInterval = null;
      }
    }
    return;
  }

  try {
    const healthResponse = await chrome.runtime.sendMessage({
      action: "getHealthStatus",
    });

    if (healthResponse && healthResponse.success) {
      updateHealthMeter(healthResponse.data);
      updateProviderInfo(healthResponse.data);
    }

    const statsResponse = await chrome.runtime.sendMessage({
      action: "getConversationStats",
    });

    if (statsResponse && statsResponse.success) {
      updateSessionStats(statsResponse.data);
    }
  } catch (error) {
    if (error.message.includes("Extension context invalidated")) {
      console.log("Extension context invalidated, stopping updates");
      contextValid = false;
      if (updateInterval) {
        clearInterval(updateInterval);
        updateInterval = null;
      }
    } else {
      console.error("Failed to update metrics:", error);
    }
  }
}

function updateHealthMeter(healthData) {
  const { status, metrics, session, tokenUsage } = healthData;

  let healthScore = 100;
  if (status === "degraded") healthScore = 70;
  if (status === "unhealthy") healthScore = 30;

  const healthMeter = document.getElementById("healthMeter");
  const healthScoreEl = document.getElementById("healthScore");
  const healthStatusEl = document.getElementById("healthStatus");

  const circumference = 283;
  const offset = circumference - (healthScore / 100) * circumference;

  healthMeter.style.strokeDashoffset = offset;
  healthMeter.className = `meter-fill health-meter ${status}`;
  healthScoreEl.textContent = Math.round(healthScore);

  healthStatusEl.textContent = status.charAt(0).toUpperCase() + status.slice(1);
  healthStatusEl.className = `meter-status ${status}`;

  document.getElementById("latencyValue").textContent = `${Math.round(
    metrics.avgLatency || 0
  )}ms`;
  document.getElementById("errorRate").textContent = `${Math.round(
    (metrics.errorRate || 0) * 100
  )}%`;
  document.getElementById("totalRequests").textContent =
    metrics.totalRequests || 0;

  if (tokenUsage) {
    updateTokenMeter(tokenUsage);
  }
}

function updateTokenMeter(tokenUsage) {
  const tokenMeter = document.getElementById("tokenMeter");
  const tokenPercentageEl = document.getElementById("tokenPercentage");
  const tokenStatusEl = document.getElementById("tokenStatus");

  const circumference = 283;
  const percentage = tokenUsage.percentage || 0;
  const offset = circumference - (percentage / 100) * circumference;

  tokenMeter.style.strokeDashoffset = offset;

  let statusClass = "";
  let statusText = "Healthy";

  if (tokenUsage.status === "critical") {
    statusClass = "critical";
    statusText = "Critical";
  } else if (tokenUsage.status === "warning") {
    statusClass = "warning";
    statusText = "Warning";
  }

  tokenMeter.className = `meter-fill token-meter ${statusClass}`;
  tokenPercentageEl.textContent = percentage;

  tokenStatusEl.textContent = statusText;
  tokenStatusEl.className = `meter-status ${
    statusClass === "critical"
      ? "unhealthy"
      : statusClass === "warning"
      ? "degraded"
      : "healthy"
  }`;

  document.getElementById("tokensUsed").textContent = formatNumber(
    tokenUsage.usage || 0
  );
  document.getElementById("tokenLimit").textContent = tokenUsage.limit
    ? formatNumber(tokenUsage.limit)
    : "--";
  document.getElementById("tokensRemaining").textContent = tokenUsage.remaining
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
  if (!hallucinationData || !hallucinationData.overallScore) {
    document.getElementById("hallucinationStatus").textContent = "No Analysis";
    document.getElementById("hallucinationScore").textContent = "0";
    document.getElementById("confidenceValue").textContent = "--";
    document.getElementById("flagsCount").textContent = "0";
    return;
  }

  const score = Math.round(hallucinationData.overallScore * 100);
  const risk = 100 - score;

  const hallucinationMeter = document.getElementById("hallucinationMeter");
  const hallucinationScoreEl = document.getElementById("hallucinationScore");
  const hallucinationStatusEl = document.getElementById("hallucinationStatus");

  const circumference = 283;
  const offset = circumference - (score / 100) * circumference;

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

  hallucinationMeter.className = `meter-fill hallucination-meter ${statusClass}`;
  hallucinationScoreEl.textContent = risk;

  hallucinationStatusEl.textContent = statusText;
  hallucinationStatusEl.className = `meter-status ${
    statusClass === "danger"
      ? "unhealthy"
      : statusClass === "warning"
      ? "degraded"
      : "healthy"
  }`;

  document.getElementById("confidenceValue").textContent = `${Math.round(
    score
  )}%`;
  document.getElementById("flagsCount").textContent =
    hallucinationData.flags?.length || 0;
}

function updateSessionStats(stats) {
  document.getElementById("sessionMessages").textContent =
    stats.conversationLength || 0;
  document.getElementById("sessionTokens").textContent = stats.totalTokens || 0;
}

function updateProviderInfo(healthData) {
  const provider = healthData.session?.provider || "--";
  document.getElementById("sessionProvider").textContent =
    provider === "chrome-builtin" ? "Chrome AI" : provider;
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

document.addEventListener("DOMContentLoaded", initialize);
