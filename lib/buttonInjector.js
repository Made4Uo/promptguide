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
    background: rgba(38, 38, 36, 0.7);
    padding-bottom: 1rem;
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
    font-size: 12px;
    justify-content: center;
    height: 25px;
    line-height: 20px;
  }

  .prompt-guide-btn:hover {
    background-size: 350%;
    background-position: right center;
  }
  
  .prompt-guide-btn:active {
    transform: translateY(0);
  }


  .prompt-loading {
    position: relative;
    overflow: hidden;
  }

  .prompt-loading {
    background: linear-gradient(135deg, #ffffff, #b22761, #ffffff);
    background-clip: text;
    color: transparent;
    background-size: 200% 100%;
    animation: shimmer 5s linear infinite;
  }

  @keyframes shimmer {
    0% {
      background-position: 200% 0;
    }
    100% {
      background-position: -200% 0;
    }
  }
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
  const clearBtn = createButton("Clear", "default", handleClearPrompt);
  const savePromptBtn = createButton("Save", "success", handleSavePrompt);

  buttonContainer.appendChild(enhanceBtn);
  buttonContainer.appendChild(summarizeBtn);
  buttonContainer.appendChild(clearBtn);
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

function getLexicalEditorInstance(element) {
  try {
    // Method 1: Check for Lexical editor in React props
    const reactPropsKey = Object.keys(element).find(
      (key) =>
        key.startsWith("__reactProps") ||
        key.startsWith("__reactInternalInstance")
    );

    if (reactPropsKey) {
      const reactProps = element[reactPropsKey];

      // Try different React internal structures
      const possiblePaths = [
        reactProps?.children?.memoizedProps?.editor,
        reactProps?.memoizedProps?.editor,
        reactProps?.return?.memoizedProps?.editor,
        reactProps?.return?.return?.memoizedProps?.editor,
      ];

      for (const editor of possiblePaths) {
        if (editor && typeof editor.update === "function") {
          return editor;
        }
      }
    }

    // Method 2: Check parent elements
    let parent = element.parentElement;
    let depth = 0;
    while (parent && depth < 5) {
      const parentReactKey = Object.keys(parent).find(
        (key) =>
          key.startsWith("__reactProps") ||
          key.startsWith("__reactInternalInstance")
      );

      if (parentReactKey) {
        const reactProps = parent[parentReactKey];
        const editor =
          reactProps?.memoizedProps?.editor ||
          reactProps?.children?.memoizedProps?.editor;
        if (editor && typeof editor.update === "function") {
          return editor;
        }
      }

      parent = parent.parentElement;
      depth++;
    }

    // Method 3: Check for global Lexical editor (some sites expose it)
    if (window.__lexicalEditor) {
      return window.__lexicalEditor;
    }
  } catch (err) {
    console.warn("Error finding Lexical editor:", err);
  }

  return null;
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

async function setChatInputValue(value) {
  const platformConfig = getPlatformConfig();
  if (!platformConfig) return;

  console.log("Setting chat input value:", platformConfig);
  const input = document.querySelector(platformConfig.chatInputSelector);
  console.log("===INPUT:", input);

  if (!input) {
    console.log(
      "❌ Input element not found with selector:",
      platformConfig.chatInputSelector
    );
    return;
  }

  console.log(
    "✅ Found input element:",
    input.tagName,
    "contentEditable:",
    input.contentEditable
  );

  if (input.tagName === "TEXTAREA" || input.tagName === "INPUT") {
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value"
    ).set;
    nativeInputValueSetter.call(input, value);

    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.focus();
  } else if (input.contentEditable === "true") {
    if (value === "") {
      input.focus();
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Try Lexical API first
      const lexicalEditor = input._lexicalEditor || input.__lexicalEditor;
      if (lexicalEditor && value === "") {
        try {
          lexicalEditor.update(() => {
            const root = lexicalEditor.getRootElement();
            root.clear();
          });
          return;
        } catch (e) {
          console.warn("Lexical API failed, falling back to DOM manipulation");
        }
      }

      // Fallback to improved DOM manipulation
      document.execCommand("selectAll", false, null);
      await new Promise((resolve) => setTimeout(resolve, 50));

      input.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "deleteContentBackward",
          bubbles: true,
          cancelable: true,
        })
      );

      if (document.execCommand) {
        document.execCommand("delete", false, null);
      }
    }
    // Focus to activate the editor
    input.focus();

    // Wait for focus to complete
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Select all existing content first
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(input);
    await new Promise((resolve) => setTimeout(resolve, 50));
    sel.removeAllRanges();
    sel.addRange(range);
    await new Promise((resolve) => setTimeout(resolve, 50));

    if (value === "") {
      input.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "deleteContent",
          bubbles: true,
          cancelable: true,
        })
      );

      input.dispatchEvent(
        new InputEvent("input", {
          inputType: "deleteContent",
          bubbles: true,
          cancelable: true,
        })
      );
    }

    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/plain", value);

    await new Promise((resolve) => setTimeout(resolve, 50));

    const pasteEvent = new ClipboardEvent("paste", {
      clipboardData: dataTransfer,
      bubbles: true,
      cancelable: true,
    });

    await new Promise((resolve) => setTimeout(resolve, 100));

    input.dispatchEvent(pasteEvent);
    // ================================
    // if (value == "") {
    //   const sel = window.getSelection();
    //   sel.removeAllRanges();
    //   const range = document.createRange();
    //   range.selectNodeContents(input);

    //   sel.addRange(range);

    //   await new Promise((resolve) => setTimeout(resolve, 50));

    //   input.dispatchEvent(
    //     new InputEvent("beforeinput", {
    //       inputType: "deleteContentBackward",
    //       bubbles: true,
    //     })
    //   );

    //   input.dispatchEvent(
    //     new InputEvent("input", {
    //       bubbles: true,
    //       cancelable: true,
    //       inputType: "insertText",
    //       data: value,
    //     })
    //   );
    //   console.log("Cleared Lexical editor content");
    // }
    return;
    // }

    // For other contentEditable elements
    // input.focus();
    // document.execCommand("selectAll", false, null);
    // document.execCommand("insertText", false, value);

    // const sel = window.getSelection();
    // sel.removeAllRanges();
    // const range = document.createRange();
    // range.selectNodeContents(input);

    // sel.addRange(range);

    // await new Promise((resolve) => setTimeout(resolve, 50));

    // input.dispatchEvent(
    //   new InputEvent("beforeinput", {
    //     inputType: "deleteContentBackward",
    //     bubbles: true,
    //   })
    // );

    // input.dispatchEvent(
    //   new InputEvent("input", {
    //     bubbles: true,
    //     cancelable: true,
    //     inputType: "insertText",
    //     data: value,
    //   })
    // );
  }
}

async function appendToChatInput(value) {
  const currentValue = getChatInputValue();
  const newValue = currentValue ? `${currentValue}\n\n${value}` : value;
  await setChatInputValue(newValue);
}

async function handleEnhancePrompt(e) {
  e.preventDefault();
  const button = e.target;
  const originalText = button.textContent;

  try {
    const platformConfig = getPlatformConfig();
    const input = document.querySelector(platformConfig.chatInputSelector);
    if (input) {
      input.classList.add("prompt-loading");
    }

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
      hostname: window.location.hostname,
    });

    console.log("Enhance response:", response);

    if (response.success) {
      await setChatInputValue(response.enhancedPrompt);
      showNotification("✅ Prompt enhanced successfully!");
    } else {
      throw new Error(response.error || "Failed to enhance prompt");
    }

    if (input) {
      input.classList.remove("prompt-loading");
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
    const platformConfig = getPlatformConfig();
    const input = document.querySelector(platformConfig.chatInputSelector);
    if (input) {
      input.classList.add("prompt-loading");
    }
    button.textContent = "⏳ Summarizing...";
    button.disabled = true;

    let conversationText =
      "Complete conversation on " +
      (platformConfig?.name || "Unknown Platform");

    try {
      // More comprehensive conversation extraction based on platform
      conversationText = await extractFullConversation(platformConfig);
    } catch (err) {
      console.log("Could not extract full conversation:", err);
      // Fallback to basic extraction
      conversationText = extractBasicConversation(platformConfig);
    }

    const response = await chrome.runtime.sendMessage({
      action: "summarizeConversation",
      conversationText: conversationText,
    });

    if (response.success) {
      appendToChatInput(`📊 Complete Chat Summary:\n${response.summary}`);
      showNotification("✅ Complete conversation summarized!");
    } else {
      throw new Error(response.error || "Failed to summarize");
    }

    if (input) {
      input.classList.remove("prompt-loading");
    }
  } catch (error) {
    console.error("Error summarizing:", error);
    showNotification("❌ Error: " + error.message, "error");
  } finally {
    button.textContent = originalText;
    button.disabled = false;
  }
}

// Enhanced conversation extraction function
async function extractFullConversation(platformConfig) {
  const hostname = window.location.hostname;
  let conversationText = "";

  try {
    // Platform-specific extraction strategies
    if (
      hostname.includes("chatgpt.com") ||
      hostname.includes("chat.openai.com")
    ) {
      conversationText = extractChatGPTConversation();
    } else if (hostname.includes("claude.ai")) {
      conversationText = extractClaudeConversation();
    } else if (hostname.includes("perplexity.ai")) {
      conversationText = extractPerplexityConversation();
    } else if (
      hostname.includes("gemini.google.com") ||
      hostname.includes("bard.google.com")
    ) {
      conversationText = extractGeminiConversation();
    } else if (
      hostname.includes("copilot.microsoft.com") ||
      hostname.includes("bing.com")
    ) {
      conversationText = extractCopilotConversation();
    } else {
      // Generic extraction for other platforms
      conversationText = extractGenericConversation();
    }

    if (!conversationText || conversationText.trim().length < 50) {
      throw new Error("Insufficient conversation content found");
    }

    return conversationText;
  } catch (error) {
    console.log("Platform-specific extraction failed:", error);
    throw error;
  }
}

// Platform-specific extraction functions
function extractChatGPTConversation() {
  const messages = document.querySelectorAll(
    '[data-message-author-role], .group\\/conversation-turn, [data-testid^="conversation-turn"]'
  );
  if (messages.length === 0) {
    // Fallback selectors for ChatGPT
    const fallbackMessages = document.querySelectorAll(
      "div[data-message-id], .text-message, .markdown"
    );
    return Array.from(fallbackMessages)
      .map((msg) => msg.textContent.trim())
      .filter((text) => text.length > 0)
      .join("\n\n---\n\n");
  }

  return Array.from(messages)
    .map((msg) => {
      const role = msg.getAttribute("data-message-author-role") || "unknown";
      const content = msg.textContent.trim();
      return `${role.toUpperCase()}: ${content}`;
    })
    .join("\n\n---\n\n");
}

function extractClaudeConversation() {
  const messages = document.querySelectorAll(
    '[data-is-streaming], .font-claude-message, div[class*="message"]'
  );
  return Array.from(messages)
    .map((msg) => {
      const isUser =
        msg.classList.contains("user") ||
        msg
          .closest('[data-is-streaming="false"]')
          ?.querySelector(".font-user-message");
      const role = isUser ? "USER" : "CLAUDE";
      const content = msg.textContent.trim();
      return `${role}: ${content}`;
    })
    .filter((text) => text.length > 10)
    .join("\n\n---\n\n");
}

function extractPerplexityConversation() {
  const messages = document.querySelectorAll(
    '[class*="message"], [class*="answer"], [class*="query"], .prose'
  );
  return Array.from(messages)
    .map((msg) => {
      const content = msg.textContent.trim();
      if (content.length > 20) {
        const isQuery =
          msg.classList.toString().includes("query") ||
          msg.closest('[class*="query"]');
        const role = isQuery ? "USER" : "PERPLEXITY";
        return `${role}: ${content}`;
      }
      return "";
    })
    .filter((text) => text.length > 0)
    .join("\n\n---\n\n");
}

function extractGeminiConversation() {
  const messages = document.querySelectorAll(
    '[data-response-index], .model-response, .user-input, [class*="message"]'
  );
  return Array.from(messages)
    .map((msg) => {
      const content = msg.textContent.trim();
      if (content.length > 20) {
        const isUser =
          msg.classList.toString().includes("user") ||
          msg.closest('[class*="user"]');
        const role = isUser ? "USER" : "GEMINI";
        return `${role}: ${content}`;
      }
      return "";
    })
    .filter((text) => text.length > 0)
    .join("\n\n---\n\n");
}

function extractCopilotConversation() {
  const messages = document.querySelectorAll(
    '[class*="message"], [class*="response"], [data-testid*="message"]'
  );
  return Array.from(messages)
    .map((msg) => {
      const content = msg.textContent.trim();
      if (content.length > 20) {
        const isUser =
          msg.classList.toString().includes("user") ||
          msg.getAttribute("data-testid")?.includes("user");
        const role = isUser ? "USER" : "COPILOT";
        return `${role}: ${content}`;
      }
      return "";
    })
    .filter((text) => text.length > 0)
    .join("\n\n---\n\n");
}

function extractGenericConversation() {
  // Generic extraction strategy for unknown platforms
  const potentialMessages = document.querySelectorAll(
    'div[role="article"], article, [class*="message"], [class*="chat"], [class*="conversation"], ' +
      '[class*="response"], [class*="answer"], [class*="reply"], .markdown, .prose, ' +
      "[data-message], [data-role], [data-author]"
  );

  return Array.from(potentialMessages)
    .map((msg) => msg.textContent.trim())
    .filter((text) => text.length > 20 && text.length < 5000) // Filter reasonable message lengths
    .join("\n\n---\n\n");
}

// Fallback basic extraction
function extractBasicConversation(platformConfig) {
  const messages = document.querySelectorAll(
    "[data-message-author-role], .markdown, article, [class*='message'], [class*='chat'], " +
      "[class*='conversation'], [class*='response'], [role='article'], .prose"
  );

  if (messages.length > 0) {
    return Array.from(messages)
      .map((m) => m.textContent.trim())
      .filter((text) => text.length > 20) // Filter out very short snippets
      .join("\n\n---\n\n");
  }

  return (
    "Current conversation on " +
    (platformConfig?.name || "Unknown Platform") +
    "\n\nNo conversation content could be extracted."
  );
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

async function handleClearPrompt(e) {
  e.preventDefault();
  const button = e.target;
  const originalText = button.textContent;

  try {
    button.textContent = "⏳ Clearing...";
    button.disabled = true;

    await setChatInputValue("");
    showNotification("✅ Prompt cleared!");
  } catch (error) {
    console.error("Error clearing prompt:", error);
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
