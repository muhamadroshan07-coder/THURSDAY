(() => {
  "use strict";

  const THURSDAY_ORIGIN = "https://muhamadroshan07-coder.github.io";
  const THURSDAY_PATH = "/THURSDAY/";

  function parsePublicHttpUrl(value) {
    if (typeof value !== "string" || value.length > 2048) {
      throw new Error("Invalid website address.");
    }

    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
      throw new Error("Only public HTTP or HTTPS websites can be opened.");
    }

    const host = url.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host === "0.0.0.0" ||
      host === "[::1]" ||
      host === "::1" ||
      host.startsWith("[fc") ||
      host.startsWith("[fd") ||
      host.startsWith("[fe80")
    ) {
      throw new Error("Local and private network addresses are not allowed.");
    }

    const parts = host.split(".");
    if (parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part))) {
      const octets = parts.map(Number);
      if (octets.some(part => part < 0 || part > 255)) {
        throw new Error("Invalid IP address.");
      }
      const [a, b] = octets;
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      ) {
        throw new Error("Private network addresses are not allowed.");
      }
    }
    return url;
  }

  // Content-script side: only accept same-window messages from the THURSDAY page.
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    let marked = false;
    const markReady = () => {
      if (document.documentElement && !marked) {
        document.documentElement.dataset.thursdayExtension = "ready";
        marked = true;
      }
    };
    markReady();
    window.addEventListener("DOMContentLoaded", markReady, { once: true });

    window.addEventListener("message", event => {
      if (event.source !== window || event.origin !== THURSDAY_ORIGIN) return;
      const message = event.data;
      if (
        !message ||
        message.source !== "THURSDAY_PAGE" ||
        message.type !== "OPEN_URL"
      ) return;

      const requestId = String(message.requestId || "").slice(0, 100);
      chrome.runtime.sendMessage(
        {
          type: "THURSDAY_OPEN_URL",
          url: message.url,
          requestId
        },
        response => {
          const runtimeError = chrome.runtime.lastError?.message || null;
          window.postMessage(
            {
              source: "THURSDAY_EXTENSION",
              type: "OPEN_RESULT",
              requestId,
              ok: Boolean(response?.ok) && !runtimeError,
              background: Boolean(response?.background),
              error: runtimeError || response?.error || null
            },
            THURSDAY_ORIGIN
          );
        }
      );
    });
    return;
  }

  // Service-worker side: verify the calling tab and create an inactive tab.
  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type !== "THURSDAY_OPEN_URL") return;

      try {
        const senderUrl = new URL(sender.url || sender.tab?.url || "");
        if (
          senderUrl.origin !== THURSDAY_ORIGIN ||
          !senderUrl.pathname.startsWith(THURSDAY_PATH)
        ) {
          throw new Error("Request did not come from the THURSDAY website.");
        }

        const target = parsePublicHttpUrl(message.url);
        const openInactiveTab = () => {
          chrome.tabs.create({ url: target.href, active: false }, tab => {
            const error = chrome.runtime.lastError?.message || null;
            if (error) sendResponse({ ok: false, error });
            else sendResponse({ ok: true, background: true, mode: "inactive-tab", tabId: tab?.id ?? null });
          });
        };

        // If another display is connected, place a separate unfocused browser
        // window there. Otherwise keep the THURSDAY tab active and add an
        // inactive tab to its current window.
        if (chrome.system?.display?.getInfo && sender.tab?.windowId != null) {
          chrome.windows.get(sender.tab.windowId, currentWindow => {
            const windowError = chrome.runtime.lastError;
            if (windowError || !currentWindow) {
              openInactiveTab();
              return;
            }
            chrome.system.display.getInfo(displays => {
              const displayError = chrome.runtime.lastError;
              if (displayError || !Array.isArray(displays) || displays.length < 2) {
                openInactiveTab();
                return;
              }
              const cx = (currentWindow.left || 0) + (currentWindow.width || 0) / 2;
              const cy = (currentWindow.top || 0) + (currentWindow.height || 0) / 2;
              const currentDisplay = displays.find(display => {
                const area = display.workArea || display.bounds;
                return area && cx >= area.left && cx < area.left + area.width &&
                  cy >= area.top && cy < area.top + area.height;
              });
              const targetDisplay = displays.find(display => display.id !== currentDisplay?.id);
              const area = targetDisplay?.workArea || targetDisplay?.bounds;
              if (!area) {
                openInactiveTab();
                return;
              }
              const width = Math.max(640, Math.min(1100, area.width));
              const height = Math.max(480, Math.min(850, area.height));
              chrome.windows.create({
                url: target.href,
                type: "normal",
                focused: false,
                left: area.left + Math.max(0, Math.floor((area.width - width) / 2)),
                top: area.top + Math.max(0, Math.floor((area.height - height) / 2)),
                width,
                height
              }, createdWindow => {
                const error = chrome.runtime.lastError?.message || null;
                if (error) openInactiveTab();
                else sendResponse({ ok: true, background: true, mode: "other-display-window", windowId: createdWindow?.id ?? null });
              });
            });
          });
        } else {
          openInactiveTab();
        }
      } catch (error) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : "Website could not be opened."
        });
      }
      return true;
    });
  }
})();
