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
    // Clear content safely
    promptsList.textContent = "";
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";

  // Clear content safely
  promptsList.textContent = "";

  // Create elements safely using DOM methods
  prompts.forEach((prompt) => {
    const promptItem = document.createElement("div");
    promptItem.className = "prompt-item";
    promptItem.setAttribute("data-id", prompt.id);

    // Create header
    const promptHeader = document.createElement("div");
    promptHeader.className = "prompt-header";

    const promptDate = document.createElement("div");
    promptDate.className = "prompt-date";
    promptDate.textContent = prompt.date;

    promptHeader.appendChild(promptDate);

    // Create text content
    const promptText = document.createElement("div");
    promptText.className = "prompt-text";
    promptText.textContent = prompt.prompt; // Safe text content

    // Create actions
    const promptActions = document.createElement("div");
    promptActions.className = "prompt-actions";

    const copyBtn = document.createElement("button");
    copyBtn.className = "prompt-btn copy";
    copyBtn.setAttribute("data-action", "copy");
    copyBtn.setAttribute("data-id", prompt.id);
    copyBtn.textContent = "Copy";

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "prompt-btn delete";
    deleteBtn.setAttribute("data-action", "delete");
    deleteBtn.setAttribute("data-id", prompt.id);
    deleteBtn.textContent = "Delete";

    promptActions.appendChild(copyBtn);
    promptActions.appendChild(deleteBtn);

    // Assemble the prompt item
    promptItem.appendChild(promptHeader);
    promptItem.appendChild(promptText);
    promptItem.appendChild(promptActions);

    // Add to the list
    promptsList.appendChild(promptItem);
  });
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
    // Use service worker message passing for consistency
    const result = await chrome.runtime.sendMessage({
      action: "getStorage",
      keys: ["savedPrompts"],
    });

    const savedPrompts = result.data?.savedPrompts || [];
    const filtered = savedPrompts.filter((p) => p.id != id);

    await chrome.runtime.sendMessage({
      action: "setStorage",
      data: { savedPrompts: filtered },
    });

    allPrompts = filtered;
    displayPrompts(allPrompts);
    showNotification("✅ Prompt deleted");
  } catch (error) {
    console.error("Error deleting:", error);
    showNotification("❌ Failed to delete", "error");
  }
};

// Add event delegation for button clicks
document.addEventListener("DOMContentLoaded", function () {
  const promptsList = document.getElementById("promptsList");

  promptsList.addEventListener("click", function (e) {
    if (e.target.classList.contains("prompt-btn")) {
      const action = e.target.getAttribute("data-action");
      const id = e.target.getAttribute("data-id");

      switch (action) {
        case "copy":
          copyPrompt(id);
          break;
        case "use":
          usePrompt(id);
          break;
        case "delete":
          deletePrompt(id);
          break;
      }
    }
  });

  // Load prompts when page is ready
  loadPrompts();
});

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
