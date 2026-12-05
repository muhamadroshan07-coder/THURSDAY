/* THURSDAY Technical Studio: advanced, browser-local research experiments. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    return el;
  };
  const append = (parent, tag, cls, text) => {
    const el = node(tag, cls, text); parent.append(el); return el;
  };
  const rng = seed => { let s = seed >>> 0; return () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296); };
  const shuffle = (items, random) => {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
  const sd = a => Math.sqrt(mean(a.map(v => (v - mean(a)) ** 2))) || 1;
  const quantile = (a, q) => {
    const s = a.slice().sort((x, y) => x - y); if (!s.length) return NaN;
    const p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
    return s[lo] + (s[hi] - s[lo]) * (p - lo);
  };
  const option = (select, value, label, selected) => select.add(new Option(label, value, false, !!selected));

  function createLab(id, heading, subtitle, marker, tag, afterSelector) {
    const panel = node("section", "studio-card full-width research-lab");
    panel.id = id;
    const head = node("div", "card-heading"), title = node("div");
    append(title, "span", "card-index", marker); append(title, "h3", "", heading);
    head.append(title, node("span", "tiny-label", tag)); panel.append(head);
    append(panel, "p", "card-copy", subtitle);
    const output = append(panel, "div", "research-output");
    output.id = id + "Output";
    const anchor = document.querySelector(afterSelector);
    if (anchor) anchor.after(panel);
    return { panel, output };
  }

  // A. ML research: k-fold evaluation, a fold-matched baseline and bootstrap intervals.
  function installMl() {
    const lab = createLab(
      "mlResearchLab", "Research validation workbench",
      "Compare random forests, gradient-boosted trees and regularised linear or logistic models using k-fold validation. Inspect fold scores, bootstrap uncertainty, duplicates and possible leakage signals. Your CSV stays in this browser.",
      "R", "K-FOLD · BASELINES · UNCERTAINTY", "#machine-learning .ml-grid"
    );
    const controls = append(lab.panel, "div", "research-controls");
    const modelWrap = append(controls, "label", "field-label", "MODEL FAMILY");
    const modelSelect = append(modelWrap, "select", "studio-select"); modelSelect.id = "mlResearchModel";
    option(modelSelect, "forest", "Random forest · bagged trees", true);
    option(modelSelect, "boost", "Gradient boosting · residual trees");
    option(modelSelect, "linear", "Regularised linear / logistic");
    const foldWrap = append(controls, "label", "field-label", "CROSS-VALIDATION FOLDS");
    const folds = append(foldWrap, "select", "studio-select"); folds.id = "mlResearchFolds";
    option(folds, "3", "3 folds"); option(folds, "5", "5 folds", true); option(folds, "10", "10 folds");
    const regWrap = append(controls, "label", "field-label", "LINEAR-MODEL L2 ONLY");
    const lambda = append(regWrap, "select", "studio-select"); lambda.id = "mlResearchLambda";
    option(lambda, "0", "None"); option(lambda, "0.01", "0.01 · light"); option(lambda, "0.1", "0.1 · balanced", true); option(lambda, "1", "1.0 · strong");
    lambda.disabled = true;
    modelSelect.addEventListener("change", () => { lambda.disabled = modelSelect.value !== "linear"; });
    const run = append(controls, "button", "primary-button", "RUN RESEARCH VALIDATION ↗"); run.id = "mlResearchRun";
    const status = append(lab.panel, "p", "status-line", "Load a CSV, select the target and features, then run the protocol.");
    status.id = "mlResearchStatus"; status.setAttribute("role", "status");
    run.addEventListener("click", () => {
      run.disabled = true; status.textContent = "Running fold-by-fold evaluation locally…"; lab.output.replaceChildren();
      try { renderMl(lab.output, evaluateMl(Number(folds.value), Number(lambda.value), modelSelect.value)); status.textContent = "Validation completed. Read the limitations before interpreting the score."; status.dataset.state = "success"; }
      catch (error) { status.textContent = error.message || "Validation failed."; status.dataset.state = "error"; }
      finally { run.disabled = false; }
    });
  }

  function evaluateMl(k, lambda, modelType) {
    const data = window.THURSDAY_STUDIO_GET_DATASET && window.THURSDAY_STUDIO_GET_DATASET();
    const target = $("mlTarget") && $("mlTarget").value;
    const features = Array.from(document.querySelectorAll("#mlFeatures input:checked")).map(x => x.value);
    const task = $("mlTask") ? $("mlTask").value : "regression";
    if (!data || !data.records || !data.records.length) throw new Error("Load a CSV dataset first.");
    if (!target || !features.length) throw new Error("Choose a target and numeric features in Model Configuration.");
    if (features.length > 10) throw new Error("Select ten or fewer features for this workbench.");
    const rows = data.records.map((record, index) => ({ index, x: features.map(f => record[f] === "" ? NaN : Number(record[f])), raw: record[target] }))
      .filter(row => row.raw !== "" && row.x.every(Number.isFinite));
    if (rows.length < Math.max(24, k * 5)) throw new Error("This experiment needs at least " + Math.max(24, k * 5) + " complete rows.");
    if (rows.length > 1600) throw new Error("The browser research trainer is capped at 1,600 complete rows.");
    let labels = [];
    if (task === "classification") {
      labels = Array.from(new Set(rows.map(r => String(r.raw)))).sort();
      if (labels.length !== 2) throw new Error("Binary classification needs exactly two target classes.");
      const counts = labels.map(label => rows.filter(r => String(r.raw) === label).length);
      if (Math.min.apply(null, counts) < k) throw new Error("Each class needs at least " + k + " examples for stratified " + k + "-fold validation.");
      rows.forEach(r => { r.y = labels.indexOf(String(r.raw)); });
    } else {
      if (!rows.every(r => Number.isFinite(Number(r.raw)))) throw new Error("Regression requires a numeric target.");
      rows.forEach(r => { r.y = Number(r.raw); });
    }
    const random = rng(20261205), buckets = Array.from({ length: k }, () => []);
    if (task === "classification") {
      labels.forEach((label, classIndex) => shuffle(rows.filter(r => String(r.raw) === label), random)
        .forEach((row, i) => buckets[(i + classIndex) % k].push(row)));
    } else shuffle(rows, random).forEach((row, i) => buckets[i % k].push(row));
    const outOfFold = new Map(), foldScores = [];
    for (let fold = 0; fold < k; fold++) {
      const test = buckets[fold], train = buckets.filter((_, i) => i !== fold).flat();
      if (task === "classification" && new Set(train.map(r => r.y)).size !== 2) throw new Error("One training fold contains only one class. Reduce folds or add examples.");
      const model = fitModel(train, features.length, task, lambda, modelType, 7100 + fold);
      const baseline = task === "regression" ? mean(train.map(r => r.y)) : (mean(train.map(r => r.y)) >= 0.5 ? 1 : 0);
      const actual = [], predicted = [], basePred = [];
      test.forEach(row => {
        const p = predictModel(model, row.x, task);
        const yhat = task === "regression" ? p : (p >= 0.5 ? 1 : 0);
        outOfFold.set(row.index, { actual: row.y, predicted: yhat, baseline });
        actual.push(row.y); predicted.push(yhat); basePred.push(baseline);
      });
      foldScores.push({ fold: fold + 1, count: test.length, score: metrics(task, actual, predicted) });
    }
    const predictions = rows.map(r => outOfFold.get(r.index));
    if (predictions.some(x => !x)) throw new Error("A row was missed during fold assignment.");
    const actual = predictions.map(x => x.actual), predicted = predictions.map(x => x.predicted), baseline = predictions.map(x => x.baseline);
    const modelMetrics = metrics(task, actual, predicted), baselineMetrics = metrics(task, actual, baseline);
    const boot = bootstrap(task, actual, predicted, 300, 92831);
    const duplicateCount = data.records.length - new Set(data.records.map(r => JSON.stringify(data.headers.map(h => r[h] || "")))).size;
    const correlated = features.map(f => {
      const j = features.indexOf(f);
      return { name: f, r: pearson(rows.map(row => row.x[j]), rows.map(row => row.y)) };
    }).filter(item => Math.abs(item.r) >= 0.98);
    const identifierLike = features.filter(f => {
      const j = features.indexOf(f);
      return new Set(rows.map(r => String(r.x[j]))).size / rows.length > 0.9;
    });
    const collinear = [];
    for (let i = 0; i < features.length; i++) for (let j = i + 1; j < features.length; j++) {
      const r = pearson(rows.map(x => x.x[i]), rows.map(x => x.x[j]));
      if (Math.abs(r) > 0.98) collinear.push(features[i] + " ↔ " + features[j] + " (r=" + r.toFixed(3) + ")");
    }
    return { k, task, target, features, labels, rows, foldScores, modelMetrics, baselineMetrics, boot, duplicateCount, correlated, identifierLike, collinear, modelType, completePct: 100 * rows.length / data.records.length };
  }
  function fitLinear(rows, count, task, lambda) {
    const mx = Array.from({ length: count }, (_, j) => mean(rows.map(r => r.x[j])));
    const sx = Array.from({ length: count }, (_, j) => sd(rows.map(r => r.x[j])));
    const my = task === "regression" ? mean(rows.map(r => r.y)) : 0;
    const sy = task === "regression" ? sd(rows.map(r => r.y)) : 1;
    const w = new Array(count).fill(0); let b = 0;
    const rate = task === "regression" ? 0.035 : 0.05, epochs = task === "regression" ? 260 : 320;
    for (let epoch = 0; epoch < epochs; epoch++) {
      const gw = new Array(count).fill(0); let gb = 0;
      rows.forEach(row => {
        const x = row.x.map((v, j) => (v - mx[j]) / sx[j]), y = task === "regression" ? (row.y - my) / sy : row.y;
        const z = b + x.reduce((s, v, j) => s + v * w[j], 0);
        const p = task === "regression" ? z : 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, z))));
        const error = p - y; gb += error;
        for (let j = 0; j < count; j++) gw[j] += error * x[j] + lambda * w[j];
      });
      b -= rate * gb / rows.length;
      for (let j = 0; j < count; j++) w[j] -= rate * gw[j] / rows.length;
    }
    return { mx, sx, my, sy, w, b };
  }
  function fitModel(rows, count, task, lambda, type, seed) {
    if (type === "forest") {
      const random = rng(seed), trees = [];
      const featureSubset = Math.max(1, Math.floor(Math.sqrt(count)));
      for (let i = 0; i < 17; i++) {
        const sample = Array.from({ length: rows.length }, () => rows[Math.floor(random() * rows.length)]);
        trees.push(buildTree(sample, 0, 4, count, task, random, featureSubset));
      }
      return { type, task, trees };
    }
    if (type === "boost") {
      const random = rng(seed), rate = 0.12, trees = [];
      const initial = task === "regression" ? mean(rows.map(r => r.y)) : Math.log(Math.max(0.001, mean(rows.map(r => r.y))) / Math.max(0.001, 1 - mean(rows.map(r => r.y))));
      const scores = new Array(rows.length).fill(initial);
      for (let stage = 0; stage < 22; stage++) {
        const residuals = rows.map((row, i) => ({
          x: row.x,
          y: row.y - (task === "regression" ? scores[i] : 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, scores[i])))))
        }));
        const tree = buildTree(residuals, 0, 2, count, "regression", random, count);
        trees.push(tree);
        rows.forEach((row, i) => { scores[i] += rate * treePrediction(tree, row.x); });
      }
      return { type, task, trees, initial, rate };
    }
    return { type: "linear", task, linear: fitLinear(rows, count, task, lambda) };
  }

  function predictModel(model, x, task) {
    if (model.type === "linear") {
      const m = model.linear, z = m.b + x.map((v, i) => (v - m.mx[i]) / m.sx[i]).reduce((s, v, i) => s + v * m.w[i], 0);
      return task === "regression" ? z * m.sy + m.my : 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, z))));
    }
    if (model.type === "forest") {
      const value = mean(model.trees.map(tree => treePrediction(tree, x)));
      return task === "classification" ? Math.max(0, Math.min(1, value)) : value;
    }
    let score = model.initial;
    model.trees.forEach(tree => { score += model.rate * treePrediction(tree, x); });
    return task === "regression" ? score : 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, score))));
  }

  function nodeImpurity(rows, task) {
    if (!rows.length) return 0;
    const centre = mean(rows.map(r => r.y));
    if (task === "classification") return rows.length * centre * (1 - centre);
    return rows.reduce((sum, row) => sum + Math.pow(row.y - centre, 2), 0);
  }

  function buildTree(rows, depth, maxDepth, featureCount, task, random, maxFeatures) {
    const value = mean(rows.map(r => r.y));
    if (depth >= maxDepth || rows.length < 8 || nodeImpurity(rows, task) < 1e-8) return { value };
    const featureIds = shuffle(Array.from({ length: featureCount }, (_, i) => i), random).slice(0, Math.min(featureCount, maxFeatures));
    const parentLoss = nodeImpurity(rows, task);
    let best = null;
    for (const feature of featureIds) {
      const sorted = Array.from(new Set(rows.map(r => r.x[feature]))).sort((a, b) => a - b);
      if (sorted.length < 2) continue;
      const candidateIndexes = [];
      const candidateCount = Math.min(8, sorted.length - 1);
      for (let i = 1; i <= candidateCount; i++) {
        const index = Math.max(1, Math.min(sorted.length - 1, Math.floor(i * sorted.length / (candidateCount + 1))));
        candidateIndexes.push(index);
      }
      for (const index of new Set(candidateIndexes)) {
        const threshold = (sorted[index - 1] + sorted[index]) / 2;
        const left = [], right = [];
        rows.forEach(row => (row.x[feature] <= threshold ? left : right).push(row));
        if (left.length < 4 || right.length < 4) continue;
        const loss = nodeImpurity(left, task) + nodeImpurity(right, task);
        if (!best || loss < best.loss) best = { feature, threshold, left, right, loss };
      }
    }
    if (!best || parentLoss - best.loss < 1e-7) return { value };
    return {
      feature: best.feature,
      threshold: best.threshold,
      left: buildTree(best.left, depth + 1, maxDepth, featureCount, task, random, maxFeatures),
      right: buildTree(best.right, depth + 1, maxDepth, featureCount, task, random, maxFeatures)
    };
  }

  function treePrediction(tree, features) {
    let current = tree;
    while (current && current.left && current.right) {
      current = features[current.feature] <= current.threshold ? current.left : current.right;
    }
    return current ? current.value : 0;
  }

  function pearson(a, b) {
    const pairs = a.map((v, i) => [v, b[i]]).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (pairs.length < 3) return 0;
    const x = mean(pairs.map(p => p[0])), y = mean(pairs.map(p => p[1]));
    let xy = 0, xx = 0, yy = 0;
    pairs.forEach(p => { xy += (p[0] - x) * (p[1] - y); xx += (p[0] - x) ** 2; yy += (p[1] - y) ** 2; });
    return xx && yy ? xy / Math.sqrt(xx * yy) : 0;
  }
  function metrics(task, actual, predicted) {
    if (task === "regression") {
      const errors = predicted.map((v, i) => v - actual[i]), rmse = Math.sqrt(mean(errors.map(e => e * e))), mae = mean(errors.map(Math.abs));
      const centre = mean(actual), total = actual.reduce((s, v) => s + (v - centre) ** 2, 0);
      return { main: rmse, rmse, mae, r2: total ? 1 - errors.reduce((s, e) => s + e * e, 0) / total : NaN };
    }
    let tp = 0, tn = 0, fp = 0, fn = 0;
    predicted.forEach((v, i) => { if (v === 1 && actual[i] === 1) tp++; else if (v === 0 && actual[i] === 0) tn++; else if (v === 1) fp++; else fn++; });
    const precision = tp + fp ? tp / (tp + fp) : 0, recall = tp + fn ? tp / (tp + fn) : 0;
    return { main: (tp + tn) / predicted.length, accuracy: (tp + tn) / predicted.length, precision, recall, f1: precision + recall ? 2 * precision * recall / (precision + recall) : 0 };
  }
  function bootstrap(task, actual, predicted, repeats, seed) {
    const random = rng(seed), scores = [];
    for (let r = 0; r < repeats; r++) {
      const a = [], p = [];
      for (let i = 0; i < actual.length; i++) { const j = Math.floor(random() * actual.length); a.push(actual[j]); p.push(predicted[j]); }
      scores.push(metrics(task, a, p).main);
    }
    return { low: quantile(scores, 0.025), high: quantile(scores, 0.975), repeats };
  }
  function renderMl(parent, r) {
    const cards = append(parent, "div", "metric-grid research-metrics");
    const values = r.task === "regression" ? [
      ["OUT-OF-FOLD RMSE", r.modelMetrics.rmse.toFixed(4), "Lower is better"],
      ["OUT-OF-FOLD MAE", r.modelMetrics.mae.toFixed(4), "Mean absolute error"],
      ["R²", Number.isFinite(r.modelMetrics.r2) ? r.modelMetrics.r2.toFixed(4) : "N/A", "Out-of-fold estimate"],
      ["95% BOOTSTRAP RMSE", r.boot.low.toFixed(4) + "–" + r.boot.high.toFixed(4), r.boot.repeats + " resamples"]
    ] : [
      ["OUT-OF-FOLD ACCURACY", (r.modelMetrics.accuracy * 100).toFixed(1) + "%", "Out-of-fold estimate"],
      ["PRECISION / RECALL", r.modelMetrics.precision.toFixed(3) + " / " + r.modelMetrics.recall.toFixed(3), "Positive class: " + r.labels[1]],
      ["F1 SCORE", r.modelMetrics.f1.toFixed(3), "Positive class"],
      ["95% BOOTSTRAP ACCURACY", (r.boot.low * 100).toFixed(1) + "–" + (r.boot.high * 100).toFixed(1) + "%", r.boot.repeats + " resamples"]
    ];
    values.forEach(v => { const c = node("article", "metric-card"); append(c, "span", "", v[0]); append(c, "strong", "", v[1]); append(c, "small", "", v[2]); cards.append(c); });
    const baseline = append(parent, "section", "research-subcard");
    append(baseline, "h4", "", "MODEL FAMILY VS SIMPLE BASELINE");
    append(baseline, "p", "research-rank", "Selected model: " + ({ forest: "Random forest", boost: "Gradient boosting", linear: "Regularised linear / logistic" }[r.modelType] || r.modelType) + ".");
    const better = r.task === "regression" ? r.modelMetrics.main < r.baselineMetrics.main : r.modelMetrics.main > r.baselineMetrics.main;
    append(baseline, "p", "", "The selected model " + (better ? "outperformed" : "did not outperform") + " the fold-matched baseline on pooled out-of-fold predictions. This is evidence about this dataset and split strategy, not a future-performance guarantee.");
    append(baseline, "p", "research-rank", "Baseline score: " + (r.task === "regression" ? "RMSE " + r.baselineMetrics.rmse.toFixed(4) : "accuracy " + (r.baselineMetrics.accuracy * 100).toFixed(1) + "%"));
    const fold = append(parent, "section", "research-subcard");
    append(fold, "h4", "", "FOLD-BY-FOLD PERFORMANCE");
    const table = append(fold, "table", "research-table");
    const h = append(table, "tr");
    ["FOLD", "ROWS", r.task === "regression" ? "RMSE" : "ACCURACY", r.task === "regression" ? "MAE" : "F1"].forEach(x => append(h, "th", "", x));
    r.foldScores.forEach(f => {
      const tr = append(table, "tr");
      [f.fold, f.count, r.task === "regression" ? f.score.rmse.toFixed(4) : (f.score.accuracy * 100).toFixed(1) + "%", r.task === "regression" ? f.score.mae.toFixed(4) : f.score.f1.toFixed(3)].forEach(x => append(tr, "td", "", x));
    });
    const audit = append(parent, "section", "research-subcard");
    append(audit, "h4", "", "DATA QUALITY & LEAKAGE SCREEN");
    const flags = [r.rows.length + " complete rows (" + r.completePct.toFixed(1) + "% of source rows).", r.duplicateCount + " duplicate rows in the original dataset."];
    if (r.identifierLike.length) flags.push("Identifier-like inputs to review: " + r.identifierLike.join(", ") + ".");
    if (r.correlated.length) flags.push("Very high feature-to-target correlation (possible leakage or structural relationship): " + r.correlated.map(x => x.name + " r=" + x.r.toFixed(3)).join(", ") + ".");
    if (r.collinear.length) flags.push("Highly correlated input pairs: " + r.collinear.join("; ") + ".");
    if (flags.length === 2) flags.push("No simple identifier or near-perfect correlation flags were raised. This is not proof that leakage is absent.");
    flags.forEach(x => append(audit, "p", "", x));
    append(parent, "p", "result-footnote", "Protocol: " + r.k + "-fold " + (r.task === "classification" ? "stratified " : "") + "cross-validation, preprocessing fitted separately inside each training fold, pooled out-of-fold scoring and " + r.boot.repeats + " bootstrap resamples. The bootstrap interval describes resampling variability conditional on these predictions; it does not capture every source of uncertainty. For time-series or grouped data, use time-aware or group-aware splits instead of random folds.");
  }

  // B. Deep learning research: configurable multilayer perceptron with Adam and early stopping.
  function installDeep() {
    const lab = createLab(
      "dlResearchLab", "Deep learning research engine",
      "Train a deeper network on nonlinear benchmarks. Inspect train/validation loss, held-out accuracy, decision surfaces, parameter count and early stopping. All computation runs in this browser.",
      "R", "ADAM · MINI-BATCH · VALIDATION", "#deep-learning .dl-grid"
    );
    const controls = append(lab.panel, "div", "research-controls dl-research-controls");
    function select(id, title, entries) {
      const wrap = append(controls, "label", "field-label", title), input = append(wrap, "select", "studio-select");
      input.id = id; entries.forEach((e, i) => option(input, e[0], e[1], i === 0)); return input;
    }
    select("dlResearchProblem", "BENCHMARK", [["spiral","Two spirals"],["moons","Two moons"],["xor","XOR quadrants"],["circle","Concentric rings"]]);
    select("dlResearchLayers", "HIDDEN LAYERS", [["16,16,8","2 → 16 → 16 → 8 → 1"],["8,8","2 → 8 → 8 → 1"],["32,16,8","2 → 32 → 16 → 8 → 1"],["32,32,16","2 → 32 → 32 → 16 → 1"]]);
    select("dlResearchActivation", "ACTIVATION", [["relu","ReLU"],["tanh","tanh"]]);
    select("dlResearchOptimizer", "OPTIMIZER", [["adam","Adam"],["sgd","Mini-batch SGD"]]);
    select("dlResearchRate", "LEARNING RATE", [["0.003","0.003 · steady"],["0.001","0.001 · cautious"],["0.01","0.01 · faster"]]);
    select("dlResearchEpochs", "MAX EPOCHS", [["220","220 epochs"],["120","120 epochs"],["320","320 epochs"]]);
    select("dlResearchBatch", "MINI-BATCH", [["24","24 samples"],["16","16 samples"],["48","48 samples"]]);
    select("dlResearchL2", "L2 WEIGHT DECAY", [["0.001","0.001 · light"],["0","0 · none"],["0.01","0.01 · stronger"]]);
    const run = append(controls, "button", "primary-button", "TRAIN RESEARCH NETWORK ↗"); run.id = "dlResearchRun";
    const status = append(lab.panel, "p", "status-line", "Choose a benchmark and architecture."); status.id = "dlResearchStatus"; status.setAttribute("role", "status");
    run.addEventListener("click", async () => {
      run.disabled = true; status.textContent = "Preparing the synthetic benchmark…"; lab.output.replaceChildren();
      await new Promise(resolve => setTimeout(resolve, 20));
      try {
        const config = {
          problem: $("dlResearchProblem").value, hidden: $("dlResearchLayers").value.split(",").map(Number),
          activation: $("dlResearchActivation").value, optimizer: $("dlResearchOptimizer").value,
          rate: Number($("dlResearchRate").value), epochs: Number($("dlResearchEpochs").value),
          batch: Number($("dlResearchBatch").value), l2: Number($("dlResearchL2").value)
        };
        renderDeep(lab.output, trainNetwork(config));
        status.textContent = "Training completed. The held-out test set was evaluated only after the best validation checkpoint was selected.";
        status.dataset.state = "success";
      } catch (error) { status.textContent = error.message || "Training failed."; status.dataset.state = "error"; }
      finally { run.disabled = false; }
    });
  }
  function benchmark(problem, count, random) {
    const points = [];
    const normal = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, random()))) * Math.cos(2 * Math.PI * random());
    for (let i = 0; i < count; i++) {
      const label = i % 2; let x, y;
      if (problem === "spiral") {
        const t = random() * 1.9 + 0.08, angle = t * Math.PI * 3.1 + label * Math.PI, radius = t / 2;
        x = radius * Math.cos(angle) + normal() * 0.035; y = radius * Math.sin(angle) + normal() * 0.035;
      } else if (problem === "moons") {
        const t = random() * Math.PI;
        x = label ? 0.55 - Math.cos(t) * 0.48 : Math.cos(t) * 0.48;
        y = label ? 0.20 - Math.sin(t) * 0.48 : Math.sin(t) * 0.48;
        x += normal() * 0.045; y += normal() * 0.045;
      } else {
        x = random() * 2 - 1; y = random() * 2 - 1;
        const actual = problem === "xor" ? (((x > 0) !== (y > 0)) ? 1 : 0) : (Math.hypot(x, y) < 0.57 ? 1 : 0);
        points.push({ x: [x, y], y: actual }); continue;
      }
      points.push({ x: [x, y], y: label });
    }
    const ordered = shuffle(points, random);
    return { train: ordered.slice(0, 336), validation: ordered.slice(336, 408), test: ordered.slice(408) };
  }
  const gaussian = random => Math.sqrt(-2 * Math.log(Math.max(1e-9, random()))) * Math.cos(2 * Math.PI * random());
  function network(hidden, activation, seed) {
    const random = rng(seed), sizes = [2].concat(hidden, [1]), weights = [], biases = [];
    for (let l = 0; l < sizes.length - 1; l++) {
      const scale = Math.sqrt((activation === "relu" ? 2 : 1) / sizes[l]);
      weights.push(Array.from({ length: sizes[l] }, () => Array.from({ length: sizes[l + 1] }, () => gaussian(random) * scale)));
      biases.push(new Array(sizes[l + 1]).fill(0));
    }
    return { sizes, activation, weights, biases };
  }
  function activate(x, kind) { return kind === "relu" ? Math.max(0, x) : Math.tanh(x); }
  function derivative(z, a, kind) { return kind === "relu" ? (z > 0 ? 1 : 0) : 1 - a * a; }
  function forward(net, input) {
    const a = [input], z = [];
    for (let l = 0; l < net.weights.length; l++) {
      const values = [], out = net.biases[l].map((bias, j) => {
        let v = bias; for (let i = 0; i < a[l].length; i++) v += a[l][i] * net.weights[l][i][j];
        values.push(v);
        return l === net.weights.length - 1 ? 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, v)))) : activate(v, net.activation);
      });
      z.push(values); a.push(out);
    }
    return { p: a[a.length - 1][0], a, z };
  }
  function clone(net) { return { sizes: net.sizes.slice(), activation: net.activation, weights: net.weights.map(m => m.map(r => r.slice())), biases: net.biases.map(r => r.slice()) }; }
  function loss(net, data) {
    return mean(data.map(p => { const v = forward(net, p.x).p; return -(p.y * Math.log(Math.max(v, 1e-9)) + (1 - p.y) * Math.log(Math.max(1 - v, 1e-9))); }));
  }
  function trainNetwork(c) {
    const data = benchmark(c.problem, 480, rng(20261205)), net = network(c.hidden, c.activation, 7712026);
    const mW = net.weights.map(m => m.map(r => r.map(() => 0))), vW = net.weights.map(m => m.map(r => r.map(() => 0)));
    const mB = net.biases.map(r => r.map(() => 0)), vB = net.biases.map(r => r.map(() => 0));
    let step = 0, best = Infinity, bestNet = clone(net), patience = 0;
    const trainLoss = [], validationLoss = [], beta1 = 0.9, beta2 = 0.999;
    const parameterCount = net.weights.reduce((s, m) => s + m.reduce((t, r) => t + r.length, 0), 0) + net.biases.reduce((s, r) => s + r.length, 0);
    for (let epoch = 0; epoch < c.epochs; epoch++) {
      const rows = shuffle(data.train, rng(epoch + 5001));
      for (let start = 0; start < rows.length; start += c.batch) {
        const batch = rows.slice(start, start + c.batch), gw = net.weights.map(m => m.map(r => r.map(() => 0))), gb = net.biases.map(r => r.map(() => 0));
        batch.forEach(sample => {
          const pass = forward(net, sample.x); let delta = [pass.p - sample.y];
          for (let l = net.weights.length - 1; l >= 0; l--) {
            const previous = pass.a[l], prevDelta = l ? new Array(previous.length).fill(0) : null;
            for (let i = 0; i < previous.length; i++) for (let j = 0; j < delta.length; j++) {
              gw[l][i][j] += previous[i] * delta[j];
              if (prevDelta) prevDelta[i] += net.weights[l][i][j] * delta[j];
            }
            for (let j = 0; j < delta.length; j++) gb[l][j] += delta[j];
            if (prevDelta) delta = prevDelta.map((v, i) => v * derivative(pass.z[l - 1][i], pass.a[l][i], net.activation));
          }
        });
        step++;
        for (let l = 0; l < net.weights.length; l++) {
          for (let i = 0; i < net.weights[l].length; i++) for (let j = 0; j < net.weights[l][i].length; j++) {
            const g = gw[l][i][j] / batch.length + c.l2 * net.weights[l][i][j];
            if (c.optimizer === "adam") {
              mW[l][i][j] = beta1 * mW[l][i][j] + (1 - beta1) * g; vW[l][i][j] = beta2 * vW[l][i][j] + (1 - beta2) * g * g;
              const mh = mW[l][i][j] / (1 - Math.pow(beta1, step)), vh = vW[l][i][j] / (1 - Math.pow(beta2, step));
              net.weights[l][i][j] -= c.rate * mh / (Math.sqrt(vh) + 1e-8);
            } else net.weights[l][i][j] -= c.rate * g;
          }
          for (let j = 0; j < net.biases[l].length; j++) {
            const g = gb[l][j] / batch.length;
            if (c.optimizer === "adam") {
              mB[l][j] = beta1 * mB[l][j] + (1 - beta1) * g; vB[l][j] = beta2 * vB[l][j] + (1 - beta2) * g * g;
              const mh = mB[l][j] / (1 - Math.pow(beta1, step)), vh = vB[l][j] / (1 - Math.pow(beta2, step));
              net.biases[l][j] -= c.rate * mh / (Math.sqrt(vh) + 1e-8);
            } else net.biases[l][j] -= c.rate * g;
          }
        }
      }
      const tr = loss(net, data.train), val = loss(net, data.validation); trainLoss.push(tr); validationLoss.push(val);
      if (val < best - 0.0001) { best = val; bestNet = clone(net); patience = 0; } else patience++;
      if (patience >= 32) break;
    }
    const probabilities = data.test.map(p => forward(bestNet, p.x).p), actual = data.test.map(p => p.y);
    let tp = 0, tn = 0, fp = 0, fn = 0;
    probabilities.forEach((p, i) => { const y = p >= 0.5 ? 1 : 0; if (y && actual[i]) tp++; else if (!y && !actual[i]) tn++; else if (y) fp++; else fn++; });
    const precision = tp + fp ? tp / (tp + fp) : 0, recall = tp + fn ? tp / (tp + fn) : 0;
    return { c, data, net: bestNet, trainLoss, validationLoss, epochs: trainLoss.length, parameters: parameterCount, accuracy: (tp + tn) / actual.length, precision, recall, f1: precision + recall ? 2 * precision * recall / (precision + recall) : 0, confusion: { tp, tn, fp, fn } };
  }
  function renderDeep(parent, r) {
    const metrics = append(parent, "div", "metric-grid research-metrics");
    [["HELD-OUT ACCURACY", (r.accuracy * 100).toFixed(1) + "%", "Test data not used for tuning"],["PRECISION / RECALL", r.precision.toFixed(3) + " / " + r.recall.toFixed(3), "Threshold 0.5"],["F1 SCORE", r.f1.toFixed(3), "Positive class"],["PARAMETERS", r.parameters.toLocaleString(), "Weights and biases"]].forEach(v => {
      const c = node("article", "metric-card"); append(c, "span", "", v[0]); append(c, "strong", "", v[1]); append(c, "small", "", v[2]); metrics.append(c);
    });
    const dual = append(parent, "div", "research-dual-grid");
    const lossCard = append(dual, "section", "research-subcard"); append(lossCard, "h4", "", "TRAINING VS VALIDATION LOSS");
    const chart = append(lossCard, "canvas", "research-chart"); chart.width = 900; chart.height = 280; chart.setAttribute("aria-label", "Training and validation loss chart"); drawLoss(chart, r);
    const surfaceCard = append(dual, "section", "research-subcard"); append(surfaceCard, "h4", "", "LEARNED DECISION SURFACE");
    const surface = append(surfaceCard, "canvas", "research-boundary"); surface.width = 720; surface.height = 450; surface.setAttribute("aria-label", "Neural-network decision surface"); drawBoundary(surface, r);
    const trace = append(parent, "section", "research-subcard"); append(trace, "h4", "", "EXPERIMENT TRACE");
    [
      "Benchmark: " + r.c.problem + " · synthetic data",
      "Architecture: " + r.net.sizes.join(" → "),
      "Activation: " + r.c.activation + " · Optimizer: " + r.c.optimizer.toUpperCase(),
      "Batch " + r.c.batch + " · learning rate " + r.c.rate + " · L2 " + r.c.l2,
      "Train / validation / test rows: " + r.data.train.length + " / " + r.data.validation.length + " / " + r.data.test.length,
      "Early stopping selected the best validation checkpoint after " + r.epochs + " epochs.",
      "Confusion matrix: TP " + r.confusion.tp + " · TN " + r.confusion.tn + " · FP " + r.confusion.fp + " · FN " + r.confusion.fn
    ].forEach(v => append(trace, "p", "", v));
    append(parent, "p", "result-footnote", "These are synthetic teaching benchmarks, not real-world performance claims. Compare architectures using several random seeds and keep an independent test set for research conclusions.");
  }
  function drawLoss(canvas, r) {
    const ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height, pad = 48;
    ctx.fillStyle = "#07111c"; ctx.fillRect(0, 0, w, h);
    const max = Math.max(0.2, ...r.trainLoss, ...r.validationLoss) * 1.08;
    ctx.font = "14px DM Sans"; ctx.fillStyle = "#91a8ba"; ctx.strokeStyle = "rgba(129,163,184,.2)";
    for (let i = 0; i <= 4; i++) { const y = pad + (h - pad - 24) * i / 4; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - 16, y); ctx.stroke(); ctx.fillText((max * (1 - i / 4)).toFixed(2), 5, y + 4); }
    [[r.trainLoss, "#84dfe9"], [r.validationLoss, "#e7bd7d"]].forEach(pair => {
      ctx.beginPath(); ctx.strokeStyle = pair[1]; ctx.lineWidth = 3;
      pair[0].forEach((v, i) => { const x = pad + (w - pad - 18) * i / Math.max(1, pair[0].length - 1), y = pad + (h - pad - 24) * (1 - v / max); if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();
    });
    ctx.fillStyle = "#84dfe9"; ctx.fillText("TRAIN", w - 142, 20); ctx.fillStyle = "#e7bd7d"; ctx.fillText("VALIDATION", w - 74, 20);
  }
  function drawBoundary(canvas, r) {
    const ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height, step = 6;
    for (let py = 0; py < h; py += step) for (let px = 0; px < w; px += step) {
      const x = px / w * 2.4 - 1.2, y = 1.2 - py / h * 2.4, p = forward(r.net, [x, y]).p, alpha = 0.08 + Math.abs(p - 0.5) * 0.5;
      ctx.fillStyle = p >= 0.5 ? "rgba(92,195,207," + alpha + ")" : "rgba(214,161,104," + alpha + ")"; ctx.fillRect(px, py, step, step);
    }
    r.data.test.forEach(point => { const x = (point.x[0] + 1.2) / 2.4 * w, y = (1.2 - point.x[1]) / 2.4 * h; ctx.beginPath(); ctx.arc(x, y, 3.8, 0, Math.PI * 2); ctx.fillStyle = point.y ? "#a2f0e9" : "#f0c98d"; ctx.fill(); ctx.strokeStyle = "#08131c"; ctx.stroke(); });
  }

  // C. Reverse engineering: heuristic source map, not execution or active testing.
  function installReverse() {
    const lab = createLab(
      "reverseDeepAudit", "Deep architecture & attack-surface map",
      "Trace file boundaries, imports, route declarations, symbol references and defensive review signals from source text. This is static inspection only: it never executes source code or contacts a target.",
      "R", "STATIC · READ-ONLY · AUTHORISED", "#reverse-engineering .reverse-grid"
    );
    const run = append(lab.panel, "button", "primary-button", "BUILD DEEP SYSTEM MAP ↗"); run.id = "reverseDeepRun";
    run.addEventListener("click", () => {
      lab.output.replaceChildren();
      const source = $("reverseCodeInput") && $("reverseCodeInput").value;
      if (!source || !source.trim()) { append(lab.output, "p", "status-line", "Load or paste authorised source code first."); return; }
      renderReverse(lab.output, inspect(source));
    });
  }
  function inspect(source) {
    const files = [], lines = source.split(/\r?\n/); let current = { path: "pasted-source.txt", text: [] };
    lines.forEach(line => {
      const header = line.match(/^\s*\/\/\s*FILE:\s*(.+?)\s*$/i);
      if (header) { if (current.text.length) files.push(current); current = { path: header[1], text: [] }; } else current.text.push(line);
    });
    if (current.text.length) files.push(current);
    const inventory = files.map(file => {
      const text = file.text.join("\n");
      const functions = Array.from(new Set(
        Array.from(text.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g), m => m[1])
        .concat(Array.from(text.matchAll(/\bdef\s+([A-Za-z_]\w*)\s*\(/g), m => m[1]))
        .concat(Array.from(text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>)/g), m => m[1]))
      )).slice(0, 100);
      const imports = Array.from(new Set(
        Array.from(text.matchAll(/^\s*import\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/gm), m => m[1])
        .concat(Array.from(text.matchAll(/^\s*from\s+([\w.]+)\s+import\b/gm), m => m[1]))
        .concat(Array.from(text.matchAll(/\brequire\s*\(\s*["']([^"']+)["']\s*\)/g), m => m[1]))
      )).slice(0, 80);
      const routes = Array.from(text.matchAll(/(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*["']([^"']+)["']/gi), m => m[1].toUpperCase() + " " + m[2]);
      return { path: file.path, text, lines: file.text.length, functions, imports, routes };
    });
    const owners = new Map();
    inventory.forEach(file => file.functions.forEach(name => { if (!owners.has(name)) owners.set(name, []); owners.get(name).push(file.path); }));
    const references = [];
    inventory.forEach(file => owners.forEach((paths, name) => {
      if (paths.includes(file.path) || references.length >= 100) return;
      if (file.text.indexOf(name + "(") >= 0 || file.text.indexOf(name + " (") >= 0) references.push({ from: file.path, to: paths[0], symbol: name });
    }));
    const checks = [
      ["critical", "Private-key block", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i, "Remove committed key material and rotate the affected key."],
      ["critical", "Credential-like literal", /\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|password)\b\s*[:=]\s*["'][A-Za-z0-9_./+=:-]{10,}["']/i, "Move secrets to a server-side secret manager and rotate real exposed values."],
      ["high", "Dynamic code execution", /\beval\s*\(|\bnew\s+Function\s*\(|\bexecSync\s*\(/i, "Avoid executing constructed strings; use fixed, validated operations."],
      ["high", "Untrusted HTML sink", /\b(?:innerHTML|outerHTML)\s*=|\binsertAdjacentHTML\s*\(|\bdocument\.write\s*\(/i, "Use textContent or vetted context-aware sanitisation for untrusted input."],
      ["high", "TLS verification disabled", /\brejectUnauthorized\s*:\s*false\b|\bverify\s*=\s*False\b|\bCERT_NONE\b/i, "Keep certificate verification enabled."],
      ["medium", "Wildcard CORS configuration", /Access-Control-Allow-Origin\s*[:=]\s*["']\*["']|origin\s*:\s*["']\*["']/i, "Restrict browser access to known application origins."],
      ["medium", "Session-like data in localStorage", /localStorage\.setItem\s*\(\s*["'][^"']*(?:token|auth|session)/i, "Review whether credentials should be stored in script-readable browser storage."]
    ];
    return {
      files: inventory,
      references,
      routes: inventory.flatMap(f => f.routes.map(route => ({ path: f.path, route }))),
      imports: inventory.flatMap(f => f.imports.map(name => ({ path: f.path, name }))),
      findings: checks.filter(rule => rule[2].test(source)).map(rule => ({ severity: rule[0], title: rule[1], fix: rule[3] })),
      sourceSignals: ["request.body", "request.json", "req.body", "URLSearchParams", "location.search", "event.data"].filter(s => source.includes(s)),
      sinkSignals: ["innerHTML", "outerHTML", "document.write", "eval(", "execSync(", "db.query("].filter(s => source.includes(s)),
      lineCount: lines.length
    };
  }
  function renderReverse(parent, report) {
    const metrics = append(parent, "div", "metric-grid research-metrics");
    [["FILES", report.files.length],["LINES", report.lineCount],["SYMBOL REFERENCES", report.references.length],["ROUTES", report.routes.length],["REVIEW SIGNALS", report.findings.length]].forEach(v => {
      const c = node("article", "metric-card"); append(c, "span", "", v[0]); append(c, "strong", "", v[1]); append(c, "small", "", "Static evidence"); metrics.append(c);
    });
    const graph = append(parent, "section", "research-subcard"); append(graph, "h4", "", "CROSS-FILE SYMBOL MAP");
    report.files.forEach(file => {
      const card = append(graph, "article", "reverse-audit-file");
      append(card, "strong", "", file.path); append(card, "small", "", file.lines + " lines · " + file.functions.length + " function symbols · " + file.imports.length + " imports");
      report.references.filter(e => e.from === file.path).slice(0, 12).forEach(e => append(card, "p", "research-rank", e.symbol + " references " + e.to));
    });
    const dual = append(parent, "div", "research-dual-grid");
    const routeBox = append(dual, "section", "research-subcard"); append(routeBox, "h4", "", "API ROUTE INVENTORY");
    report.routes.slice(0, 70).forEach(x => append(routeBox, "p", "research-rank", x.route + " · " + x.path));
    if (!report.routes.length) append(routeBox, "p", "field-note", "No common route declarations matched.");
    const importBox = append(dual, "section", "research-subcard"); append(importBox, "h4", "", "IMPORT / DEPENDENCY INVENTORY");
    report.imports.slice(0, 70).forEach(x => append(importBox, "p", "research-rank", x.name + " · " + x.path));
    const audit = append(parent, "section", "research-subcard"); append(audit, "h4", "", "DEFENSIVE REVIEW SIGNALS");
    if (!report.findings.length) append(audit, "p", "", "No matches from this small ruleset. That is not proof of security.");
    report.findings.forEach(x => { const c = append(audit, "article", "reverse-audit-finding " + x.severity); append(c, "strong", "", x.severity.toUpperCase() + " · " + x.title); append(c, "p", "", x.fix); });
    append(audit, "p", "field-note", "Possible input markers: " + (report.sourceSignals.join(", ") || "none matched") + ". Potential sensitive sinks: " + (report.sinkSignals.join(", ") || "none matched") + ". These are signals, not a verified end-to-end data-flow trace.");
    append(parent, "p", "result-footnote", "Static maps are heuristic. Dynamic dispatch, aliases, generated code, reflection and framework behaviour may be missed. The tool does not run code, test live systems, bypass access controls or prove that a vulnerability is exploitable.");
  }

  document.addEventListener("DOMContentLoaded", () => { installMl(); installDeep(); installReverse(); });
})();