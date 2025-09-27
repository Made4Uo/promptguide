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

    const container = document.createElement("div");
    container.innerHTML = html;
    shadowRoot.appendChild(container);

    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("sidebar.js");
    script.type = "module";
    shadowRoot.appendChild(script);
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

chrome.storage.sync.get(["showSidebar"], (result) => {
  if (result.showSidebar !== false) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        injectSidebar();
        injectButtons();
      });
    } else {
      injectSidebar();
      injectButtons();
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
