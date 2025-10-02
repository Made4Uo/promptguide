export const PLATFORM_SELECTORS = {
  "chat.openai.com": {
    name: "ChatGPT",
    chatInputSelector: "#thread-bottom #prompt-textarea",
    chatInputContainer: 'form[data-type="unified-composer"]',
    buttonInsertLocation: "beforeend",
    buttonContainerClass:
      "#thread-bottom .flex.h-\\[var\\(--composer-container-height\\,100\\%\\)\\]",
    messageContainer: "#thread div.flex.flex-col.text-sm",
    messageSelector: "article.text-token-text-primary",
  },
  "chatgpt.com": {
    name: "ChatGPT",
    chatInputSelector: "#prompt-textarea",
    chatInputContainer:
      'form[data-type="unified-composer"], form.group\\2f composer',
    buttonInsertLocation: "beforeend",
    buttonContainerClass:
      "#thread-bottom .flex.h-\\[var\\(--composer-container-height\\,100\\%\\)\\]",
    messageContainer: "#thread div.flex.flex-col.text-sm",
    messageSelector: "article.text-token-text-primary",
  },
  "claude.ai": {
    name: "Claude",
    chatInputSelector: 'div[contenteditable="true"]',
    chatInputContainer: "fieldset",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-claude",
    messageContainer:
      "body div.flex-1.flex.flex-col.gap-3.px-4.max-w-3xl.mx-auto.w-full.pt-1",
    messageSelector: "[data-test-render-count]",
  },
  "perplexity.ai": {
    name: "Perplexity",
    chatInputSelector: "#ask-input",
    chatInputContainer: ".grow.block .bg-raised",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: '[data-testid="submit-button"]',
    messageContainer:
      ".border-subtlest.ring-subtlest.divide-subtlest .isolate.mx-auto.px-md",
    messageSelector: ".isolate > .max-w-threadContentWidth",
  },
  "www.perplexity.ai": {
    name: "Perplexity",
    chatInputSelector: "#ask-input",
    chatInputContainer: ".grow.block .bg-raised",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: '[data-testid="submit-button"]',
    messageContainer:
      ".border-subtlest.ring-subtlest.divide-subtlest .isolate.mx-auto.px-md",
    messageSelector: ".isolate > .max-w-threadContentWidth",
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
    chatInputSelector: "rich-textarea .ql-editor.textarea",
    chatInputContainer: ".input-area-container",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: "prompt-guide-buttons-gemini",
    messageContainer: "infinite-scroller",
    messageSelector: "user-query,model-response",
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
  "chat.deepseek.com": {
    name: "DeepSeek",
    chatInputSelector: 'textarea[placeholder="Message DeepSeek"]',
    chatInputContainer: "div.aaff8b8f",
    buttonInsertLocation: "beforeend",
    buttonContainerClass: 'div[role="button"]',
    messageContainer: "._0f72b0b.ds-scroll-area",
    messageSelector: ".ds-message",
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

const CHATBOTS_CONFIG = [
  {
    name: "Perplexity",
    selectors: [
      "textarea.overflow-auto",
      'textarea[placeholder="Ask anything..."]',
      "textarea.w-full.font-sans",
      'div[role="textbox"]',
      "#ask-input", // New selector for updated Perplexity editable div
    ],
    parentSelector: [
      "div.bg-background.w-full.outline-none.focus\\:outline-none.focus\\:ring-borderMain",
      "div.bg-background-50.w-full.outline-none.focus\\:outline-none.focus\\:ring-borderMain", // New wrapper class in updated UI
      "div.grid-rows-1fr-auto.grid.grid-cols-3",
      "div.col-start-1.col-end-4",
    ],
    buttonContainerClass: "prompt-perfect-buttons-perplexity",
    urlCheck: (url) => url.includes("perplexity.ai"),
  },
  {
    name: "GoogleAIStudio",
    selectors: [
      'textarea.textarea.gmat-body-medium[placeholder="Type something"]',
      'ms-autosize-textarea textarea[placeholder="Type something"]',
      ".prompt-input-wrapper textarea",
    ],
    parentSelector: [
      "div.prompt-input-wrapper",
      "div.prompt-input-wrapper-container",
      "div.text-wrapper",
    ],
    buttonContainerClass: "prompt-perfect-buttons-googleaistudio",
    urlCheck: (url) => url.includes("aistudio.google.com"),
  },
  {
    name: "ChatGPT",
    selectors: [
      'div#prompt-textarea.ProseMirror[contenteditable="true"]',
      'div.ProseMirror[contenteditable="true"]',
      "#prompt-textarea",
    ],
    parentSelector:
      "div.bg-token-bg-primary.cursor-text.overflow-clip.bg-clip-padding.p-2\\.5",
    buttonContainerClass: "prompt-perfect-buttons-chatgpt",
    urlCheck: (url) => {
      if (url.includes("chatgpt.com/gpts")) return false;
      return url.includes("chatgpt.com") || url.includes("chat.openai.com");
    },
  },

  {
    name: "Gemini",
    selectors: [
      '.ql-editor[contenteditable="true"]',
      '.textarea[contenteditable="true"]',
      "#prompt-textarea",
      "textarea",
      'input[type="text"]',
      '.ql-editor[contenteditable="true"]',
    ],
    // parentSelector: '.text-input-field_textarea-wrapper, .input-area, [data-node-type="input-area"]',
    parentSelector: "div.input-area-container",
    buttonContainerClass: "prompt-perfect-buttons-gemini",
    urlCheck: (url) => url.includes("gemini.google.com"),
  },
  {
    name: "Sora",
    selectors: [
      'textarea.flex.w-full.rounded-md.text-sm[placeholder="Describe your video..."]',
      'textarea[placeholder="Describe your video..."]',
      'textarea[placeholder="Describe your image..."]',
    ],
    parentSelector:
      "div.absolute.bottom-2.left-1\\/2.hidden.w-full.max-w-\\[800px\\].-translate-x-1\\/2.px-3.tablet\\:block",
    buttonContainerClass: "prompt-perfect-buttons-sora",
  },
  {
    name: "Claude",
    selectors: [
      'div[contenteditable="true"][translate="no"][enterkeyhint="enter"]',
      '.ProseMirror[contenteditable="true"]',
    ],
    parentSelector: [
      "div.flex.flex-col.bg-bg-000.gap-1\\.5.border-0\\.5.border-border-300.pl-4.pt-2\\.5.pr-2\\.5.pb-2\\.5.-mx-1.sm\\:mx-0.items-stretch.transition-all.duration-200.relative.shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.035\\)\\].focus-within\\:shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.075\\)\\].hover\\:border-border-200.focus-within\\:border-border-200.cursor-text.z-10.rounded-t-2xl.border-b-0",
      "div.flex.flex-col.bg-bg-000.gap-1\\.5.border-0\\.5.border-border-300.pl-4.pt-2\\.5.pr-2\\.5.pb-2\\.5.sm\\:mx-0.items-stretch.transition-all.duration-200.relative.shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.035\\)\\].focus-within\\:shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.075\\)\\].hover\\:border-border-200.focus-within\\:border-border-200.cursor-text.z-10.rounded-2xl",
      "div.flex.flex-col.bg-bg-000.gap-1\\.5.border-0\\.5.border-border-300.pl-4.pt-2\\.5.pr-2\\.5.pb-2\\.5.sm\\:mx-0.items-stretch.transition-all.duration-200.relative.shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.035\\)\\].focus-within\\:shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.075\\)\\].hover\\:border-border-200.focus-within\\:border-border-200.cursor-text.z-10.rounded-2xl",
      "div.flex.flex-col.bg-bg-000.gap-1\\.5.border-0\\.5.border-border-300.pl-4.pt-2\\.5.pr-2\\.5.pb-2\\.5.sm\\:mx-0.items-stretch.transition-all.duration-200.relative.shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.035\\)\\].focus-within\\:shadow-\\[0_0\\.25rem_1\\.25rem_rgba\\(0\\,0\\,0\\,0\\.075\\)\\].hover\\:border-border-200.focus-within\\:border-border-200.cursor-text.z-10.rounded-t-2xl.border-b-0",
      "div.flex.flex-col.bg-bg-000",
    ],
    buttonContainerClass: "prompt-perfect-buttons-claude",
    urlCheck: (url) => url.includes("claude.ai"),
  },
  {
    name: "Copilot",
    selectors: [
      "textarea#userInput",
      'textarea[placeholder="Message Copilot"]',
      ".block.min-h-user-input.w-full.resize-none",
    ],
    parentSelector: "div.w-expanded-composer",
    buttonContainerClass: "prompt-perfect-buttons-copilot",
  },
  {
    name: "Grok",
    selectors: [
      // Super Grok (contenteditable)
      'div.tiptap.ProseMirror[contenteditable="true"]',
      'div.query-bar div[contenteditable="true"]',
      // Regular Grok (textarea)
      'textarea[aria-label="Ask Grok anything"]',
      "textarea.w-full.px-2.\\@\\[480px\\]\\/input\\:px-3.bg-transparent",
    ],
    parentSelector: [
      "div.query-bar.group.z-10.bg-surface-l2",
      "div.relative.z-10",
    ],
    buttonContainerClass: "prompt-perfect-buttons-grok",
    urlCheck: (url) => url.includes("grok.com"),
  },
  {
    name: "GrokX",
    selectors: [
      "textarea.r-30o5oe.r-1dz5y72.r-1niwhzg.r-17gur6a.r-1yadl64.r-deolkf.r-homxoj.r-poiln3.r-1ny4l3l.r-xyw6el.r-13awgt0.r-ubezar.r-k8qxaj.r-1knelpx.r-13qz1uu.r-fdjqy7",
      'textarea[placeholder="Ask anything"]',
    ],
    parentSelector: [
      "div.css-175oi2r.r-1yadl64.r-eqz5dr.r-16y2uox.r-1wbh5a2.r-1niwhzg.r-13awgt0.r-ubezar.r-erd55g.r-1wtj0ep.r-1noe1sz.r-13qz1uu",
      "div.css-175oi2r",
    ],
    buttonContainerClass: "prompt-perfect-buttons-grok-x",
    urlCheck: (url) => url.includes("x.com/i/grok"),
  },
  {
    name: "NotebookLM",
    selectors: ["textarea.query-box-input"],
    parentSelector: "div.omnibar-container",
    buttonContainerClass: "prompt-perfect-buttons-notebooklm",
    urlCheck: (url) => url.includes("notebooklm.google.com"),
  },
  {
    name: "ProjectIDX",
    selectors: [
      "textarea.l",
      "textarea[placeholder=\"Enter a prompt or '/' for commands\"]",
    ],
    parentSelector: "div.Tf.is.R.Pf", // Updated parent selector to use the disclaimer div
    buttonContainerClass: "prompt-perfect-buttons-projectidx",
    urlCheck: (url) => url.includes("idx.google.com"),
  },
  {
    name: "DeepSeek",
    selectors: [
      "textarea#chat-input._27c9245",
      "textarea#chat-input.ds-scroll-area",
      "textarea._27c9245.ds-scroll-area",
      'textarea[placeholder="Message DeepSeek"]',
    ],
    parentSelector: [
      "div._24fad49",
      "div.relative", // Add a more generic fallback parent
    ],
    buttonContainerClass: "prompt-perfect-buttons-deepseek",
    urlCheck: (url) => url.includes("chat.deepseek.com"),
  },
  {
    name: "Manus",
    selectors: [
      'textarea[placeholder="Give Manus a task to work on..."]',
      "textarea.flex.rounded-md.border-input",
    ],
    parentSelector: [
      "div.pb-3.relative.bg-\\[var\\(--background-gray-main\\)\\]",
      "div.flex.flex-col.bg-\\[var\\(--background-gray-main\\)\\].w-full",
      "div.flex.flex-col.gap-3.rounded-\\[22px\\]",
    ],
    buttonContainerClass: "prompt-perfect-buttons-manus",
    urlCheck: (url) => url.includes("manus.im"),
  },
];
