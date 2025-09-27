export const PLATFORM_SELECTORS = {
  "chat.openai.com": {
    name: "ChatGPT",
    chatInputSelector: "#thread-bottom #prompt-textarea",
    chatInputContainer: 'form[data-type="unified-composer"]',
    buttonInsertLocation: "beforeend",
    buttonContainerClass:
      "#thread-bottom .flex.h-\\[var\\(--composer-container-height\\,100\\%\\)\\]",
  },
  "chatgpt.com": {
    name: "ChatGPT",
    chatInputSelector: "#thread-bottom #prompt-textarea",
    chatInputContainer: 'form[data-type="unified-composer"]',
    buttonInsertLocation: "beforeend",
    buttonContainerClass:
      "#thread-bottom .flex.h-\\[var\\(--composer-container-height\\,100\\%\\)\\]",
  },
  "claude.ai": {
    name: "Claude",
    chatInputSelector: 'div[contenteditable="true"]',
    chatInputContainer: "fieldset",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-claude",
  },
  "perplexity.ai": {
    name: "Perplexity",
    chatInputSelector: 'textarea[placeholder*="Ask"]',
    chatInputContainer: "form",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-perplexity",
  },
  "www.perplexity.ai": {
    name: "Perplexity",
    chatInputSelector: 'textarea[placeholder*="Ask"]',
    chatInputContainer: "form",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-perplexity",
  },
  "labs.perplexity.ai": {
    name: "Perplexity Labs",
    chatInputSelector: 'textarea[placeholder*="Ask"]',
    chatInputContainer: "form",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-perplexity",
  },
  "gemini.google.com": {
    name: "Gemini",
    chatInputSelector: 'rich-textarea[aria-label*="Enter"]',
    chatInputContainer: ".input-area-container",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-gemini",
  },
  "bard.google.com": {
    name: "Bard",
    chatInputSelector: "rich-textarea",
    chatInputContainer: ".input-area",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-bard",
  },
  "copilot.microsoft.com": {
    name: "Copilot",
    chatInputSelector: "textarea#userInput",
    chatInputContainer:
      'div[data-testid="composer-content"] > div.w-expanded-composer > div',
    buttonInsertLocation: "beforeend",
    buttonContainerClass: 'button[data-testid="submit-button"]',
  },
  "www.bing.com": {
    name: "Bing Chat",
    chatInputSelector: 'textarea[class*="Input"]',
    chatInputContainer: 'div[class*="InputContainer"]',
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-bing",
  },
  "poe.com": {
    name: "Poe",
    chatInputSelector: 'textarea[class*="GrowingTextArea"]',
    chatInputContainer: "footer",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-poe",
  },
  "you.com": {
    name: "You.com",
    chatInputSelector: 'textarea[placeholder*="Ask"]',
    chatInputContainer: 'div[class*="searchBar"]',
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-you",
  },
  "chat.mistral.ai": {
    name: "Mistral",
    chatInputSelector: "textarea",
    chatInputContainer: "form",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-mistral",
  },
  "huggingface.co": {
    name: "HuggingFace",
    chatInputSelector: 'textarea[placeholder*="Ask"]',
    chatInputContainer: "form",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-huggingface",
  },
  "app.forefront.ai": {
    name: "Forefront",
    chatInputSelector: "textarea",
    chatInputContainer: 'div[class*="input"]',
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-forefront",
  },
};

export function getPlatformConfig() {
  const hostname = window.location.hostname;
  return PLATFORM_SELECTORS[hostname] || null;
}
