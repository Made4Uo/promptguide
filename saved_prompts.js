let allPrompts = [];

async function loadPrompts() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: "getSavedPrompts",
      limit: 100,
    });

    if (response.success) {
      allPrompts = response.prompts;
      displayPrompts(allPrompts);
    }
  } catch (error) {
    console.error("Error loading prompts:", error);
  }
}

function displayPrompts(prompts) {
  const promptsList = document.getElementById("promptsList");
  const emptyState = document.getElementById("emptyState");

  if (!prompts || prompts.length === 0) {
    promptsList.innerHTML = "";
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";

  promptsList.innerHTML = prompts
    .map(
      (prompt) => `
    <div class="prompt-item" data-id="${prompt.id}">
      <div class="prompt-header">
        <div class="prompt-date">${prompt.date}</div>
      </div>
      <div class="prompt-text">${escapeHtml(prompt.prompt)}</div>
      <div class="prompt-actions">
        <button class="prompt-btn copy" onclick="copyPrompt('${
          prompt.id
        }')">📋 Copy</button>
        <button class="prompt-btn copy" onclick="usePrompt('${
          prompt.id
        }')">📋 Use</button>
        <button class="prompt-btn delete" onclick="deletePrompt('${
          prompt.id
        }')">🗑️ Delete</button>
      </div>
    </div>
  `
    )
    .join("");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

window.usePrompt = async function (id) {
  const prompt = allPrompts.find((p) => p.id == id);
  if (!prompt) return;

  try {
    await navigator.clipboard.writeText(prompt.prompt);
    showNotification("✅ Copied to clipboard!");
  } catch (error) {
    console.error("Error copying:", error);
    showNotification("❌ Failed to copy", "error");
  }
};

window.copyPrompt = async function (id) {
  const prompt = allPrompts.find((p) => p.id == id);
  if (!prompt) return;

  try {
    await navigator.clipboard.writeText(prompt.prompt);
    showNotification("✅ Copied to clipboard!");
  } catch (error) {
    console.error("Error copying:", error);
    showNotification("❌ Failed to copy", "error");
  }
};

window.deletePrompt = async function (id) {
  if (!confirm("Are you sure you want to delete this prompt?")) return;

  try {
    const result = await chrome.storage.local.get(["savedPrompts"]);
    const savedPrompts = result.savedPrompts || [];
    const filtered = savedPrompts.filter((p) => p.id != id);

    await chrome.storage.local.set({ savedPrompts: filtered });

    allPrompts = filtered;
    displayPrompts(allPrompts);
    showNotification("✅ Prompt deleted");
  } catch (error) {
    console.error("Error deleting:", error);
    showNotification("❌ Failed to delete", "error");
  }
};

function showNotification(message, type = "success") {
  const notification = document.createElement("div");
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 20px;
    background: ${type === "error" ? "#ef4444" : "#10b981"};
    color: white;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 10000;
    font-size: 14px;
  `;
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => notification.remove(), 3000);
}

document.getElementById("searchInput").addEventListener("input", (e) => {
  const searchTerm = e.target.value.toLowerCase();
  if (!searchTerm) {
    displayPrompts(allPrompts);
    return;
  }

  const filtered = allPrompts.filter((p) =>
    p.prompt.toLowerCase().includes(searchTerm)
  );
  displayPrompts(filtered);
});

loadPrompts();
