let sidebarInjected = false;
let shadowHost = null;
let contextInvalidated = false;

function handleContextInvalidation() {
  if (contextInvalidated) return; // Only show once
  contextInvalidated = true;

  // Hide the sidebar if it exists
  if (shadowHost) {
    shadowHost.style.display = "none";
  }

  // Create a notification banner
  const banner = document.createElement("div");
  banner.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #ff6b6b;
    color: white;
    padding: 12px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 10000000;
    font-size: 14px;
    font-family: system-ui, -apple-system, sans-serif;
    animation: slideIn 0.3s ease;
  `;
  banner.innerHTML = `
    <strong>Prompt Guide Extension Updated</strong><br>
    Please refresh the page to continue using the extension.
    <button onclick="location.reload()" style="
      margin-left: 10px;
      padding: 4px 8px;
      background: white;
      color: #ff6b6b;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-weight: bold;
    ">Refresh Now</button>
  `;

  document.body.appendChild(banner);

  // Auto-remove after 10 seconds
  setTimeout(() => {
    if (banner.parentNode) {
      banner.remove();
    }
  }, 10000);
}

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
    // Message tracker loaded successfully
  };
  script.onerror = (err) => {
    // Try fallback version if primary fails

    // Try fallback version
    const fallbackScript = document.createElement("script");
    fallbackScript.src = chrome.runtime.getURL("lib/messageTrackerFallback.js");
    fallbackScript.type = "module";
    fallbackScript.onload = () => {
      // Fallback message tracker loaded successfully
    };
    fallbackScript.onerror = (fallbackErr) => {
      console.error("Both message trackers failed:", fallbackErr);
    };
    document.head.appendChild(fallbackScript);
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
      // Check if extension context is still valid
      if (!chrome.runtime?.id) {
        window.postMessage(
          {
            source: "prompt-guide-content",
            responseId: event.data.requestId,
            response: {
              success: false,
              error: "Extension context invalidated. Please refresh the page.",
            },
          },
          "*"
        );
        handleContextInvalidation();
        return;
      }

      // Add the current tab's URL to help identify it
      const payload = {
        ...event.data.payload,
        fromUrl: window.location.href,
        fromHostname: window.location.hostname,
      };
      const response = await chrome.runtime.sendMessage(payload);
      window.postMessage(
        {
          source: "prompt-guide-content",
          responseId: event.data.requestId,
          response: response,
        },
        "*"
      );
    } catch (error) {
      // Check if this is a context invalidation error
      if (error.message?.includes("Extension context invalidated")) {
        window.postMessage(
          {
            source: "prompt-guide-content",
            responseId: event.data.requestId,
            response: {
              success: false,
              error: "Extension was reloaded. Please refresh the page.",
            },
          },
          "*"
        );
        handleContextInvalidation();
      } else {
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
  }

  // Handle message tracker messages
  if (event.data.source === "prompt-guide-tracker") {
    try {
      // Check if extension context is still valid
      if (!chrome.runtime?.id) {
        // Extension context invalidated, skip message
        return;
      }

      // Special handling for conversation change events
      if (event.data.action === "conversationChanged") {
        // Notify sidebar and service worker of conversation change

        // Notify sidebar directly via postMessage
        window.postMessage(
          {
            source: "prompt-guide-content",
            action: "conversationChanged",
            data: event.data.data,
          },
          "*"
        );
      }

      const response = await chrome.runtime.sendMessage({
        action: event.data.action,
        data: event.data.data,
        fromUrl: window.location.href,
        fromHostname: window.location.hostname,
      });
    } catch (error) {
      // Check if this is a context invalidation error
      if (error.message?.includes("Extension context invalidated")) {
        // Extension was reloaded/updated. User needs to refresh.
        // Optionally show a notification to the user
        handleContextInvalidation();
      } else {
        console.error(`Content: Error forwarding ${event.data.action}:`, error);
      }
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
