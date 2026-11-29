(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const DEFAULT_SYMBOLS = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "TSLA"];
  const WATCHLIST_KEY = "thursday.market.watchlist.v1";
  let watchlist = loadWatchlist();
  let client = null;
  let refreshing = false;

  function loadWatchlist() {
    try {
      const value = JSON.parse(localStorage.getItem(WATCHLIST_KEY) || "null");
      if (Array.isArray(value)) {
        const clean = value.map((item) => String(item).toUpperCase().trim())
          .filter((item) => /^[A-Z0-9.-]{1,15}$/.test(item));
        if (clean.length) return [...new Set(clean)].slice(0, 8);
      }
    } catch (_) {}
    return DEFAULT_SYMBOLS.slice();
  }
  function saveWatchlist() {
    try { localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist)); } catch (_) {}
  }
  function clock() {
    const now = new Date();
    $("marketClock").textContent = now.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
    }) + " IST";
  }
  function formatPrice(value, currency) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "—";
    return new Intl.NumberFormat("en-IN", {
      style: "currency", currency: currency || "USD",
      minimumFractionDigits: 2, maximumFractionDigits: 4
    }).format(number);
  }
  function formatNumber(value, digits = 2) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(digits) : "—";
  }
  function formatQuoteTime(timestamp) {
    const value = Number(timestamp);
    if (!Number.isFinite(value) || value <= 0) return "—";
    return new Date(value * 1000).toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false
    }) + " IST";
  }
  function setQuoteStatus(message, state = "") {
    const node = $("quoteStatus");
    node.textContent = message;
    node.className = "quote-status" + (state ? " " + state : "");
  }
  function renderPlaceholder(message) {
    const tbody = $("quoteRows");
    tbody.replaceChildren();
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.className = "empty-row";
    cell.textContent = message;
    row.appendChild(cell);
    tbody.appendChild(row);
  }
  function renderQuotes(quotes) {
    const tbody = $("quoteRows");
    tbody.replaceChildren();
    const bySymbol = new Map((quotes || []).map((item) => [item.symbol, item]));
    watchlist.forEach((symbol) => {
      const quote = bySymbol.get(symbol);
      const row = document.createElement("tr");
      const name = document.createElement("td");
      name.innerHTML = '<span class="symbol-name"></span><span class="symbol-currency"></span>';
      name.querySelector(".symbol-name").textContent = symbol;
      name.querySelector(".symbol-currency").textContent = quote?.currency || "";
      row.appendChild(name);

      const price = document.createElement("td");
      price.textContent = quote?.ok ? formatPrice(quote.price, quote.currency) : (quote?.error ? "Unavailable" : "—");
      row.appendChild(price);

      const change = document.createElement("td");
      const changeValue = Number(quote?.change);
      change.textContent = quote?.ok ? ((changeValue > 0 ? "+" : "") + formatNumber(changeValue)) : "—";
      if (Number.isFinite(changeValue)) change.className = changeValue > 0 ? "positive" : changeValue < 0 ? "negative" : "";
      row.appendChild(change);

      const percent = document.createElement("td");
      const percentValue = Number(quote?.percentChange);
      percent.textContent = quote?.ok ? ((percentValue > 0 ? "+" : "") + formatNumber(percentValue) + "%") : "—";
      if (Number.isFinite(percentValue)) percent.className = percentValue > 0 ? "positive" : percentValue < 0 ? "negative" : "";
      row.appendChild(percent);

      const exchange = document.createElement("td");
      exchange.textContent = quote?.exchange || "—";
      row.appendChild(exchange);

      const time = document.createElement("td");
      time.textContent = quote?.ok ? formatQuoteTime(quote.timestamp) : "—";
      row.appendChild(time);

      const action = document.createElement("td");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-symbol";
      remove.textContent = "×";
      remove.title = "Remove " + symbol;
      remove.setAttribute("aria-label", "Remove " + symbol + " from watchlist");
      remove.addEventListener("click", () => {
        watchlist = watchlist.filter((item) => item !== symbol);
        if (!watchlist.length) watchlist = DEFAULT_SYMBOLS.slice(0, 3);
        saveWatchlist();
        refreshQuotes();
      });
      action.appendChild(remove);
      row.appendChild(action);
      tbody.appendChild(row);
    });
  }
  async function ensureClient() {
    if (client) return client;
    const cfg = window.THURSDAY_CONFIG || {};
    if (!cfg.supabaseUrl || !cfg.supabasePublishableKey || !window.supabase?.createClient) {
      throw new Error("THURSDAY's secure market gateway is not configured on this website.");
    }
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      const { error: authError } = await client.auth.signInAnonymously();
      if (authError) throw authError;
    }
    return client;
  }
  async function refreshQuotes() {
    if (refreshing) return;
    refreshing = true;
    $("refreshQuotes").disabled = true;
    $("refreshQuotes").textContent = "↻ LOADING";
    setQuoteStatus("REQUESTING SECURE QUOTES");
    try {
      const supabase = await ensureClient();
      const { data, error } = await supabase.functions.invoke("thursday-ai", {
        body: { action: "market", symbols: watchlist }
      });
      if (error) {
        let message = error.message || "The quote service did not respond.";
        try {
          const body = await error.context?.json?.();
          if (body?.error) message = body.error;
        } catch (_) {}
        throw new Error(message);
      }
      if (!data?.ok) throw new Error(data?.error || "The quote service returned an unexpected response.");
      renderQuotes(data.quotes || []);
      const okCount = (data.quotes || []).filter((item) => item.ok).length;
      setQuoteStatus(okCount + " / " + watchlist.length + " QUOTES RECEIVED", okCount ? "online" : "error");
      $("lastUpdated").textContent = new Date().toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
      }) + " IST";
      $("quoteRefreshLabel").textContent = "LAST CHECK · " + $("lastUpdated").textContent;
    } catch (error) {
      const message = String(error?.message || "Market quote service is unavailable.");
      renderPlaceholder(message.includes("TWELVE_DATA_API_KEY")
        ? "Real-time quotes are not enabled. Add TWELVE_DATA_API_KEY as a server-side GitHub Actions secret using a provider plan that permits quote display on this website, then redeploy the AI gateway. If the site is available to other users, confirm redistribution rights first. Delayed market widgets remain available below."
        : message);
      setQuoteStatus("LIVE QUOTES NOT CONNECTED", "error");
      $("lastUpdated").textContent = "QUOTE ROUTE OFFLINE";
    } finally {
      refreshing = false;
      $("refreshQuotes").disabled = false;
      $("refreshQuotes").textContent = "↻ REFRESH";
    }
  }

  $("addSymbolForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("symbolInput");
    const symbol = input.value.toUpperCase().trim();
    if (!/^[A-Z0-9.-]{1,15}$/.test(symbol)) {
      input.setCustomValidity("Enter a ticker symbol such as AAPL or BRK.B.");
      input.reportValidity();
      input.setCustomValidity("");
      return;
    }
    if (watchlist.includes(symbol)) {
      input.value = "";
      return;
    }
    if (watchlist.length >= 8) {
      input.setCustomValidity("The watchlist can contain up to 8 symbols.");
      input.reportValidity();
      input.setCustomValidity("");
      return;
    }
    watchlist.push(symbol);
    saveWatchlist();
    input.value = "";
    refreshQuotes();
  });
  $("refreshQuotes").addEventListener("click", refreshQuotes);
  document.querySelectorAll("[data-symbol]").forEach((button) => {
    button.addEventListener("click", () => {
      const chart = $("advancedChart");
      const symbol = button.dataset.symbol;
      chart.setAttribute("symbol", symbol);
      $("chartSymbolLabel").textContent = symbol;
      document.querySelectorAll("[data-symbol]").forEach((item) => item.classList.toggle("active", item === button));
    });
  });

  function mountNewsWidget() {
    const host = $("newsWidget");
    const container = document.createElement("div");
    container.className = "tradingview-widget-container";
    container.style.width = "100%";
    const inner = document.createElement("div");
    inner.className = "tradingview-widget-container__widget";
    container.appendChild(inner);
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-timeline.js";
    script.textContent = JSON.stringify({
      feedMode: "all_symbols",
      displayMode: "regular",
      colorTheme: "dark",
      isTransparent: true,
      locale: "en",
      width: "100%",
      height: 650
    });
    container.appendChild(script);
    host.replaceChildren(container);
  }

  clock();
  window.setInterval(clock, 1000);
  mountNewsWidget();
  refreshQuotes();
  window.setInterval(refreshQuotes, 60000);
})();
