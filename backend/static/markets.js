(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  function clock() {
    const now = new Date();
    $("marketClock").textContent = now.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
    }) + " IST";
    $("lastUpdated").textContent = now.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false
    }) + " IST";
  }
  function mountMarketOverview() {
    const host = $("marketOverview");
    const container = document.createElement("div");
    container.className = "tradingview-widget-container";
    container.style.width = "100%";
    const inner = document.createElement("div");
    inner.className = "tradingview-widget-container__widget";
    container.appendChild(inner);
    const credit = document.createElement("div");
    credit.className = "tradingview-widget-copyright";
    const link = document.createElement("a");
    link.href = "https://www.tradingview.com/markets/";
    link.target = "_blank";
    link.rel = "noopener nofollow";
    link.textContent = "Market data";
    credit.append(link, document.createTextNode(" by TradingView"));
    container.appendChild(credit);
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js";
    script.textContent = JSON.stringify({
      colorTheme: "dark",
      dateRange: "1D",
      showChart: false,
      locale: "en",
      largeChartUrl: "",
      isTransparent: true,
      showSymbolLogo: true,
      showFloatingTooltip: false,
      width: "100%",
      height: "360",
      tabs: [
        {
          title: "India",
          symbols: [
            { s: "NSE:NIFTY", d: "NIFTY 50" },
            { s: "BSE:SENSEX", d: "SENSEX" },
            { s: "NSE:BANKNIFTY", d: "NIFTY BANK" }
          ],
          originalTitle: "India"
        },
        {
          title: "Global",
          symbols: [
            { s: "FOREXCOM:SPXUSD", d: "S&P 500" },
            { s: "FOREXCOM:NSXUSD", d: "NASDAQ 100" },
            { s: "FOREXCOM:DJI", d: "Dow Jones" }
          ],
          originalTitle: "Global"
        }
      ]
    });
    container.appendChild(script);
    host.replaceChildren(container);
  }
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
      height: 580
    });
    container.appendChild(script);
    host.replaceChildren(container);
  }
  clock();
  window.setInterval(clock, 1000);
  mountMarketOverview();
  mountNewsWidget();
})();
