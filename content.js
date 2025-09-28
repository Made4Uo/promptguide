let sidebarInjected = false;
let shadowHost = null;

function injectSidebar() {
  if (sidebarInjected) return;

  shadowHost = document.createElement("div");
  shadowHost.id = "prompt-guide-shadow-host";

  const shadowRoot = shadowHost.attachShadow({ mode: "open" });

  Promise.all([
    fetch(chrome.runtime.getURL("sidebar.html")).then((r) => r.text()),
    fetch(chrome.runtime.getURL("sidebar.css")).then((r) => r.text()),
  ]).then(([html, css]) => {
    const style = document.createElement("style");
    style.textContent = css;
    shadowRoot.appendChild(style);

    const container = document.createElement("prompt-guide-sidebar");
    container.innerHTML = html;
    shadowRoot.appendChild(container);

    window.__PROMPT_GUIDE_SHADOW_ROOT__ = shadowRoot;
    console.log("🌟 Prompt Guide sidebar injected");

    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("sidebar.js");
    script.type = "module";
    document.head.appendChild(script);
  });

  document.body.appendChild(shadowHost);
  sidebarInjected = true;
}

async function injectButtons() {
  const { injectButtons: inject } = await import(
    chrome.runtime.getURL("lib/buttonInjector.js")
  );
  inject();
}

function startMessageTracking() {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("lib/messageTracker.js");
  script.type = "module";
  script.onload = () => {
    console.log("Message tracker loaded");
  };
  script.onerror = (err) => {
    console.error("Failed to load message tracker:", err);
  };
  document.head.appendChild(script);
}

chrome.storage.sync.get(["showSidebar"], (result) => {
  if (result.showSidebar !== false) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        injectSidebar();
        injectButtons();
        startMessageTracking();
      });
    } else {
      injectSidebar();
      injectButtons();
      startMessageTracking();
    }
  }
});

window.addEventListener("message", async (event) => {
  // Handle sidebar messages
  if (event.data.source === "prompt-guide-sidebar") {
    try {
      const response = await chrome.runtime.sendMessage(event.data.payload);
      window.postMessage(
        {
          source: "prompt-guide-content",
          responseId: event.data.requestId,
          response: response,
        },
        "*"
      );
    } catch (error) {
      window.postMessage(
        {
          source: "prompt-guide-content",
          responseId: event.data.requestId,
          response: { success: false, error: error.message },
        },
        "*"
      );
    }
  }

  // Handle message tracker messages
  if (event.data.source === "prompt-guide-tracker") {
    try {
      const response = await chrome.runtime.sendMessage({
        action: event.data.action,
        data: event.data.data,
      });
    } catch (error) {
      console.error(`Content: Error forwarding ${event.data.action}:`, error);
    }
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "toggleSidebar") {
    if (shadowHost) {
      shadowHost.style.display =
        shadowHost.style.display === "none" ? "block" : "none";
    } else {
      injectSidebar();
    }
    sendResponse({ success: true });
  } else if (request.action === "updateHallucination") {
    if (shadowHost && shadowHost.shadowRoot) {
      const widget = shadowHost.shadowRoot.getElementById("healthWidget");
      if (widget) {
        const event = new CustomEvent("updateHallucination", {
          detail: request.data,
        });
        widget.dispatchEvent(event);
      }
    }
    sendResponse({ success: true });
  }
});
