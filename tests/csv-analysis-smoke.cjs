"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { Blob } = require("node:buffer");
const { TextDecoder } = require("node:util");

const workerSource = fs.readFileSync("backend/static/csv-analysis-worker.js", "utf8");

async function analyseCsv(name, csv) {
  const messages = [];
  const self = { postMessage(message) { messages.push(message); } };
  const context = vm.createContext({ self, TextDecoder, Blob, Math });
  vm.runInContext(workerSource, context, { filename: "csv-analysis-worker.js" });
  const file = new Blob([csv], { type: "text/csv" });
  Object.defineProperty(file, "name", { value: name });
  await self.onmessage({ data: { jobId: 17, file } });
  const result = messages.find(message => message.done)?.result;
  const error = messages.find(message => message.error)?.error;
  assert.ok(result, error || "CSV worker did not return a completed result.");
  return result;
}

(async () => {
  const lines = ["date,temperature,rainfall,station"];
  for (let i = 1; i <= 20; i++) {
    lines.push(["2026-01-" + String(i).padStart(2, "0"), i, i === 10 ? "" : 2 * i + 1, i % 2 ? "North" : "South"].join(","));
  }
  const small = await analyseCsv("known-pattern.csv", lines.join("\n"));
  const temperature = small.columns.find(column => column.name === "temperature");
  const rainfall = small.columns.find(column => column.name === "rainfall");
  const relation = small.relationships.find(item => item.x === "temperature" && item.y === "rainfall");

  assert.equal(small.rowCount, 20);
  assert.equal(small.dateColumn, "date");
  assert.equal(temperature.mean, 10.5);
  assert.equal(temperature.median, 10.5);
  assert.equal(temperature.q1, 5.75);
  assert.equal(temperature.q3, 15.25);
  assert.equal(temperature.iqr, 9.5);
  assert.equal(temperature.quantileSampleSize, 20);
  assert.equal(rainfall.missingPercent, 5);
  assert.ok(relation, "Expected a computed temperature/rainfall relationship.");
  assert.equal(relation.n, 19);
  assert.equal(relation.pearsonR, 1);
  assert.equal(relation.slopeYOnX, 2);
  assert.equal(relation.intercept, 1);
  assert.equal(small.relationshipSampling, "all_rows");

  const largeLines = ["index,x,y"];
  for (let i = 1; i <= 1200; i++) largeLines.push([i, i, 3 * i - 2].join(","));
  const large = await analyseCsv("large-known-pattern.csv", largeLines.join("\n"));
  const x = large.columns.find(column => column.name === "x");
  const largeRelation = large.relationships.find(item => item.x === "x" && item.y === "y");

  assert.equal(large.rowCount, 1200);
  assert.equal(x.mean, 600.5, "Mean must use every parsed row, not just the sample.");
  assert.equal(x.quantileSampleSize, 512, "Large-file distribution analysis must use a bounded reservoir.");
  assert.equal(large.relationshipSampleRows, 800);
  assert.equal(large.relationshipSampling, "reservoir_sample");
  assert.ok(largeRelation);
  assert.equal(largeRelation.pearsonR, 1);
  assert.equal(largeRelation.slopeYOnX, 3);
  assert.equal(largeRelation.intercept, -2);

  process.stdout.write("Deep CSV analysis tests passed: full-scan moments, quartiles, missingness, sample scope, correlation and regression.\n");
})().catch(error => {
  process.stderr.write(String(error.stack || error) + "\n");
  process.exitCode = 1;
});
