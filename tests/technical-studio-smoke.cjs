const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1512, height: 1000 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: [
      "window.supabase={createClient:function(){return {",
      "auth:{getSession:async function(){return {data:{session:null},error:null};},signInAnonymously:async function(){return {data:{session:{access_token:'test-session'}},error:null};}},",
      "functions:{invoke:async function(name,options){if(options.body.action==='status')return {data:{ok:true,providers:{openrouter:{configured:true,model:'test-model'}}},error:null};return {data:{ok:true,reply:'test response',model:'test-model'},error:null};}}",
      "};}};"
    ].join("")
  }));
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("https://fonts.gstatic.com/**", route => route.abort());
  try {
    await page.goto("http://127.0.0.1:4173/static/technical-studio.html", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelectorAll(".research-lab").length === 3);
    assert.equal(await page.locator(".research-lab").count(), 3, "All three advanced research panels should be installed, including those inside inactive tabs.");

    const rows = ["hours,practice,attendance,score"];
    for (let i = 0; i < 80; i++) {
      const hours = (i % 10) + 1;
      const practice = (i * 3) % 8;
      const attendance = 70 + (i * 7) % 30;
      const score = 18 + hours * 4 + practice * 2 + Math.round(attendance / 10) + (i % 5);
      rows.push([hours, practice, attendance, score].join(","));
    }
    await page.locator("#mlFileInput").setInputFiles({
      name: "research-sample.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(rows.join("\n"))
    });
    await page.waitForFunction(() => {
      const target = document.querySelector("#mlTarget");
      return target && !target.disabled && target.options.length === 4;
    });
    await page.selectOption("#mlTarget", "score");
    await page.locator("#mlResearchRun").click();
    await page.waitForFunction(() => document.querySelector("#mlResearchRun")?.disabled === false, { timeout: 20000 });
    const mlStatus = await page.locator("#mlResearchStatus").innerText();
    assert.ok(mlStatus.includes("Validation completed"), "ML trainer returned: " + mlStatus);
    await page.waitForFunction(() => document.querySelectorAll("#mlResearchLabOutput .metric-card").length === 4, { timeout: 5000 });
    const mlText = await page.locator("#mlResearchLabOutput").innerText();
    assert.ok(mlText.includes("FOLD-BY-FOLD PERFORMANCE"), "ML research should show fold metrics.");
    assert.ok(mlText.includes("BOOTSTRAP"), "ML research should show uncertainty estimates.");
    assert.ok(mlText.includes("Selected model: Random forest"), "ML research should run the selected Random Forest model.");
    await page.selectOption("#mlResearchModel", "boost");
    await page.locator("#mlResearchRun").click();
    await page.waitForFunction(() => document.querySelector("#mlResearchLabOutput")?.innerText.includes("Selected model: Gradient boosting"), { timeout: 15000 });
    await page.selectOption("#mlResearchModel", "linear");
    await page.locator("#mlResearchRun").click();
    await page.waitForFunction(() => document.querySelector("#mlResearchLabOutput")?.innerText.includes("Selected model: Regularised linear / logistic"), { timeout: 15000 });

    await page.locator('[data-tab="deep-learning"]').click();
    await page.waitForSelector("#dlResearchRun", { state: "visible" });
    await page.locator("#dlResearchRun").click();
    await page.waitForFunction(() => document.querySelectorAll("#dlResearchLabOutput .metric-card").length === 4, { timeout: 25000 });
    const dlText = await page.locator("#dlResearchLabOutput").innerText();
    assert.ok(dlText.includes("TRAINING VS VALIDATION LOSS"), "Deep learning research should show loss curves.");
    assert.ok(dlText.includes("LEARNED DECISION SURFACE"), "Deep learning research should draw a learned decision surface.");

    await page.locator('[data-tab="reverse-engineering"]').click();
    await page.locator("#reverseCodeInput").fill([
      "// FILE: server.py",
      "from fastapi import FastAPI",
      "app = FastAPI()",
      "@app.get('/api/health')",
      "def health():",
      "    return {'ok': True}",
      "// FILE: client.js",
      "function loadHealth() {",
      "  return fetch('/api/health');",
      "}"
    ].join("\n"));
    await page.locator("#reverseDeepRun").click();
    await page.waitForFunction(() => document.querySelector("#reverseDeepAuditOutput")?.innerText.includes("API ROUTE INVENTORY"), { timeout: 5000 });
    const reverseText = await page.locator("#reverseDeepAuditOutput").innerText();
    assert.ok(reverseText.includes("GET /api/health"), "Reverse engineering should inventory declared API routes.");
    assert.ok(reverseText.includes("CROSS-FILE SYMBOL MAP"), "Reverse engineering should map source files.");

    assert.deepEqual(errors, [], "Technical Studio should not generate uncaught browser errors: " + JSON.stringify(errors));
    process.stdout.write("Technical Studio advanced research smoke tests passed.\n");
  } finally {
    await browser.close();
  }
})().catch(error => {
  process.stderr.write(String(error.stack || error) + "\n");
  process.exitCode = 1;
});
