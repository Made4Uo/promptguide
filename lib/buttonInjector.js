import { getPlatformConfig } from "./platformSelectors.js";

let buttonsInjected = false;
let chatInputElement = null;

const BUTTON_STYLES = `
  .prompt-guide-button-container {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: center;
    margin-top: 0.5rem;
  }

  .prompt-guide-buttons-claude {
    background: rgba(38, 38, 36, 0.7); 
    padding-top: 0.5rem;
    padding-bottom: 1rem;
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
    position: relative !important;
    overflow: hidden !important;
    background: linear-gradient(135deg, #f3f4f6, #9b1276, #f3f4f6);
    background-size: 200% 100% !important;
    background-clip: text !important;
    color: transparent !important;
    animation: shimmer-prompt 3s linear infinite !important;
  }

  /* Override platform-specific transparent backgrounds */
  textarea.prompt-loading,
  div[contenteditable="true"].prompt-loading,
  input.prompt-loading {
    background-color: unset !important;
    background-image: linear-gradient(135deg, #f3f4f6, #9b1276, #f3f4f6);
    background-size: 200% 100% !important;
    background-clip: text !important;
    color: transparent !important;
  }

  /* Specific targeting for DeepSeek */
  chat-deepseek-com textarea.prompt-loading,
  [class*="deepseek"] textarea.prompt-loading,
  .prompt-guide-platform-chat-deepseek-com .prompt-loading {
    background-color: unset !important;
    background-image: linear-gradient(135deg, #f3f4f6, #9b1276, #f3f4f6);
    background-size: 200% 100% !important;
    background-clip: text !important;
    color: transparent !important;
  }


  @keyframes shimmer-prompt {
    0% {
      background-position-x: 200%;
      background-position-y: 0%;
    }
    100% {
      background-position-x: -200%;
      background-position-y: 0%;
    }
  }

`;

export function injectButtons() {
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
          element.getAttribute("data-lexical-editor") === "true"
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

async function appendToChatInput(value) {
  const currentValue = getChatInputValue();
  const newValue = currentValue ? `${currentValue}\n\n${value}` : value;

  await injectPromptToPage(newValue);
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
      await injectPromptToPage(response.enhancedPrompt);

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
    } else if (
      hostname.includes("chat.deepseek.com") ||
      hostname.includes("deepseek.com")
    ) {
      conversationText = extractDeepSeekConversation();
    } else if (
      hostname.includes("chat.mistral.com") ||
      hostname.includes("mistral.com")
    ) {
      conversationText = extractMistralConversation();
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

function extractDeepSeekConversation() {
  const messages = document.querySelectorAll(".ds-message");
  return Array.from(messages)
    .map((msg) => {
      const content = msg.textContent.trim();
      if (content.length > 20) {
        const isUser = msg.classList.toString().includes("d29f3d7d");
        const role = isUser ? "USER" : "DEEPSEEK";
        return `${role}: ${content}`;
      }
      return "";
    })
    .filter((text) => text.length > 0)
    .join("\n\n---\n\n");
}

function extractMistralConversation() {
  const messages = document.querySelectorAll(
    "[data-message-author-role].group"
  );
  return Array.from(messages)
    .map((msg) => {
      const content = msg.textContent.trim();
      if (content.length > 20) {
        const isUser = msg
          .getAttribute("data-message-author-role")
          ?.includes("user");
        const role = isUser ? "USER" : "MISTRAL";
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

      // Notify sidebar to refresh prompts panel
      window.postMessage(
        {
          source: "prompt-guide-button",
          action: "promptSaved",
          data: { prompt: prompt, timestamp: new Date().toISOString() },
        },
        "*"
      );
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
    const platformConfig = getPlatformConfig();
    const input = document.querySelector(platformConfig.chatInputSelector);
    if (input) {
      input.classList.add("prompt-loading");
    }

    button.textContent = "⏳ Clearing...";
    button.disabled = true;

    await injectPromptToPage("");
    showNotification("✅ Prompt cleared!");
    if (input) {
      input.classList.remove("prompt-loading");
    }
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
