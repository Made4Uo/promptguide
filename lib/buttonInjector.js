import { getPlatformConfig } from "./platformSelectors.js";

let buttonsInjected = false;
let chatInputElement = null;

const BUTTON_STYLES = `
  .prompt-guide-button-container {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: center;
  }

  .prompt-guide-buttons-claude {
    margin-bottom: 1rem;
  }

  .prompt-guide-platform-chatgpt-com, .prompt-guide-buttons-gemini {
    margin-top: 1rem;
  }
  
  .prompt-guide-btn {
    width: fit-content;
    display: flex;
    padding: 3px 6px;
    gap: 0.4rem;
    border: none;
    font-weight: bold;
    border-radius: 4px;
    cursor: pointer;
    text-shadow: 2px 2px 3px rgb(136 0 136 / 50%);
    background: linear-gradient(
        15deg,
        #880088,
        #aa2068,
        #cc3f47,
        #de6f3d,
        #f09f33,
        #de6f3d,
        #cc3f47,
        #aa2068,
        #880088
      )
    no-repeat;
    background-size: 500%;
    background-position: left center;
    transition: background 0.3s ease;
    color: #f5f5f5;
    min-width: 70px;
    font-size: 14px;
    justify-content: center;
    height: 25px;
    line-height: 1.2;
  }

  .prompt-guide-btn:hover {
    background-size: 350%;
    background-position: right center;
  }


  
  .prompt-guide-btn:active {
    transform: translateY(0);
  }
  
  // .prompt-guide-btn.primary {
  //   background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  //   color: white;
  //   border-color: #667eea;
  // }
  
  // .prompt-guide-btn.primary:hover {
  //   background: linear-gradient(135deg, #5568d3 0%, #63408a 100%);
  // }
  
  // .prompt-guide-btn.success {
  //   background: #10b981;
  //   color: white;
  //   border-color: #059669;
  // }
  
  // .prompt-guide-btn.success:hover {
  //   background: #059669;
  // }
`;

export function injectButtons() {
  console.log("Injecting buttons", buttonsInjected);
  if (buttonsInjected) return;

  const platformConfig = getPlatformConfig();
  if (!platformConfig) {
    console.log("Prompt Guide: Platform not configured");
    return;
  }

  injectStyles();

  const observer = new MutationObserver(() => {
    const container = document.querySelector(platformConfig.chatInputContainer);
    chatInputElement = document.querySelector(platformConfig.chatInputSelector);

    if (
      container &&
      chatInputElement &&
      !document.querySelector(".prompt-guide-button-container")
    ) {
      createButtonContainer(container, platformConfig);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  const container = document.querySelector(platformConfig.chatInputContainer);
  chatInputElement = document.querySelector(platformConfig.chatInputSelector);
  if (container && chatInputElement) {
    createButtonContainer(container, platformConfig);
  }

  buttonsInjected = true;
}

function injectStyles() {
  const styleElement = document.createElement("style");
  styleElement.id = "prompt-guide-button-styles";
  styleElement.textContent = BUTTON_STYLES;
  document.head.appendChild(styleElement);
}

function createButtonContainer(container, platformConfig) {
  const buttonContainer = document.createElement("prompt-guide");
  const platformClass = `prompt-guide-platform-${window.location.hostname.replace(
    /\./g,
    "-"
  )}`;
  buttonContainer.className = `prompt-guide-button-container ${platformConfig.buttonContainerClass} ${platformClass}`;

  const enhanceBtn = createButton("Enhance", "primary", handleEnhancePrompt);
  const summarizeBtn = createButton("Summarize", "default", handleSummarize);
  const savePromptBtn = createButton("Save", "success", handleSavePrompt);

  buttonContainer.appendChild(enhanceBtn);
  buttonContainer.appendChild(summarizeBtn);
  buttonContainer.appendChild(savePromptBtn);

  container.insertAdjacentElement(
    platformConfig.buttonInsertLocation,
    buttonContainer
  );
}

function createButton(text, variant, onClick) {
  const button = document.createElement("button");
  button.className = `prompt-guide-btn ${variant}`;
  button.textContent = text;
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function getChatInputValue() {
  const platformConfig = getPlatformConfig();
  if (!platformConfig) return "";

  const input = document.querySelector(platformConfig.chatInputSelector);
  if (!input) return "";

  if (input.tagName === "TEXTAREA" || input.tagName === "INPUT") {
    return input.value;
  } else if (input.contentEditable === "true") {
    return input.innerText || input.textContent;
  }

  return "";
}

function setChatInputValue(value) {
  const platformConfig = getPlatformConfig();
  if (!platformConfig) return;

  const input = document.querySelector(platformConfig.chatInputSelector);
  if (!input) return;

  if (input.tagName === "TEXTAREA" || input.tagName === "INPUT") {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  } else if (input.contentEditable === "true") {
    input.innerText = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function appendToChatInput(value) {
  const currentValue = getChatInputValue();
  const newValue = currentValue ? `${currentValue}\n\n${value}` : value;
  setChatInputValue(newValue);
}

async function handleEnhancePrompt(e) {
  e.preventDefault();
  const button = e.target;
  const originalText = button.textContent;

  try {
    button.textContent = "⏳ Enhancing...";
    button.disabled = true;

    const originalPrompt = getChatInputValue();
    if (!originalPrompt.trim()) {
      alert("Please enter a prompt first");
      return;
    }

    const response = await chrome.runtime.sendMessage({
      action: "enhancePrompt",
      prompt: originalPrompt,
    });

    if (response.success) {
      setChatInputValue(response.enhancedPrompt);
      showNotification("✅ Prompt enhanced successfully!");
    } else {
      throw new Error(response.error || "Failed to enhance prompt");
    }
  } catch (error) {
    console.error("Error enhancing prompt:", error);
    showNotification("❌ Error: " + error.message, "error");
  } finally {
    button.textContent = originalText;
    button.disabled = false;
  }
}

async function handleSummarize(e) {
  e.preventDefault();
  const button = e.target;
  const originalText = button.textContent;

  try {
    button.textContent = "⏳ Summarizing...";
    button.disabled = true;

    const platformConfig = getPlatformConfig();
    let conversationText = "Current conversation on " + platformConfig.name;
    
    try {
      const messages = document.querySelectorAll('[data-message-author-role], .markdown, article');
      if (messages.length > 0) {
        conversationText = Array.from(messages)
          .slice(-20)
          .map(m => m.textContent)
          .join('\n\n---\n\n');
      }
    } catch (err) {
      console.log('Could not extract messages:', err);
    }

    const response = await chrome.runtime.sendMessage({
      action: "summarizeConversation",
      conversationText: conversationText,
    });

    if (response.success) {
      appendToChatInput(`📊 Session Summary:\n${response.summary}`);
      showNotification("✅ Session summarized!");
    } else {
      throw new Error(response.error || "Failed to summarize");
    }
  } catch (error) {
    console.error("Error summarizing:", error);
    showNotification("❌ Error: " + error.message, "error");
  } finally {
    button.textContent = originalText;
    button.disabled = false;
  }
}

async function handleSavePrompt(e) {
  e.preventDefault();
  const button = e.target;
  const originalText = button.textContent;

  try {
    button.textContent = "⏳ Saving...";
    button.disabled = true;

    const prompt = getChatInputValue();
    if (!prompt.trim()) {
      alert("Please enter a prompt first");
      return;
    }

    const response = await chrome.runtime.sendMessage({
      action: "savePrompt",
      prompt: prompt,
      timestamp: new Date().toISOString(),
    });

    if (response.success) {
      showNotification("✅ Prompt saved!");
    } else {
      throw new Error(response.error || "Failed to save prompt");
    }
  } catch (error) {
    console.error("Error saving prompt:", error);
    showNotification("❌ Error: " + error.message, "error");
  } finally {
    button.textContent = originalText;
    button.disabled = false;
  }
}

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
    z-index: 2147483647;
    font-size: 14px;
    font-weight: 500;
    animation: slideIn 0.3s ease;
  `;
  notification.textContent = message;

  const style = document.createElement("style");
  style.textContent = `
    @keyframes slideIn {
      from { transform: translateX(400px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `;
  document.head.appendChild(style);

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = "slideIn 0.3s ease reverse";
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}
