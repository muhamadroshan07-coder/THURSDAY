(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const escapeText = value => String(value == null ? "" : value);
  const SAMPLE_CSV = "study_hours,practice_tests,sleep_hours,exam_score\n1,0,6,35\n2,1,7,43\n3,1,6,48\n4,2,7,57\n5,2,8,63\n6,3,7,70\n7,3,8,76\n8,4,7,84\n2,0,8,40\n3,2,8,54\n4,1,6,52\n5,3,6,66\n6,2,8,72\n7,4,7,82\n8,3,8,85\n9,4,7,91\n1,1,8,39\n4,3,7,60\n6,4,8,78\n9,5,8,96";
  let dataset = null;
  let lastMlRun = null;
  let lastDlRun = null;

  function switchTab(name, updateLocation) {
    const valid = ["machine-learning", "deep-learning", "reverse-engineering"];
    if (!valid.includes(name)) name = "machine-learning";
    document.querySelectorAll("[data-tab]").forEach(button => {
      const active = button.dataset.tab === name;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll("[data-panel]").forEach(panel => {
      const active = panel.dataset.panel === name;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });
    if (updateLocation) history.replaceState(null, "", "#" + name);
  }

  document.querySelectorAll("[data-tab]").forEach(button => {
    button.addEventListener("click", () => switchTab(button.dataset.tab, true));
  });
  window.addEventListener("hashchange", () => switchTab(location.hash.slice(1), false));
  switchTab(location.hash.slice(1) || "machine-learning", false);

  function parseCsv(text) {
    const source = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (quoted) {
        if (ch === '"') {
          if (source[i + 1] === '"') { cell += '"'; i += 1; }
          else quoted = false;
        } else cell += ch;
      } else if (ch === '"' && cell.length === 0) quoted = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[i + 1] === "\n") i += 1;
        row.push(cell); cell = "";
        if (row.some(value => value.trim() !== "")) rows.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.some(value => value.trim() !== "")) rows.push(row);
    if (quoted) throw new Error("The CSV has an opening quote without a matching closing quote.");
    if (rows.length < 2) throw new Error("The CSV needs a header row and at least one data row.");
    const headers = rows[0].map((value, index) => (value.trim() || ("column_" + (index + 1))));
    if (new Set(headers).size !== headers.length) throw new Error("Every CSV column must have a unique header name.");
    const records = rows.slice(1).map(values => {
      const record = {};
      headers.forEach((header, index) => { record[header] = String(values[index] == null ? "" : values[index]).trim(); });
      return record;
    });
    return { headers, records };
  }

  function isNumericColumn(records, key) {
    const values = records.map(row => row[key]).filter(value => value !== "");
    return values.length > 0 && values.every(value => Number.isFinite(Number(value)));
  }

  function setMlStatus(message, state) {
    const node = $("mlRunStatus");
    node.textContent = message;
    node.dataset.state = state || "";
  }

  function loadDataset(name, text) {
    try {
      if (text.length > 2000000) throw new Error("This CSV is larger than 2 MB. Use a smaller sample for this browser learning tool.");
      const parsed = parseCsv(text);
      if (parsed.records.length > 5000) throw new Error("This learning workbench is limited to 5,000 data rows per run.");
      if (parsed.headers.length > 40) throw new Error("This learning workbench supports up to 40 CSV columns.");
      dataset = { name, headers: parsed.headers, records: parsed.records };
      lastMlRun = null;
      $("mlResults").hidden = true;
      $("mlDatasetStatus").textContent = name + " · " + parsed.records.length.toLocaleString() + " rows · " + parsed.headers.length + " columns · processed in this browser";
      $("mlDatasetStatus").dataset.state = "ready";
      $("mlPreviewWrap").hidden = false;
      renderPreview();
      updateMlControls();
      setMlStatus("Dataset loaded. Choose a target and input features.", "success");
    } catch (error) {
      dataset = null;
      $("mlDatasetStatus").textContent = error.message || "The CSV could not be read.";
      $("mlDatasetStatus").dataset.state = "error";
      $("mlPreviewWrap").hidden = true;
      $("mlTarget").disabled = true;
      $("mlTrainButton").disabled = true;
      $("mlFeatures").replaceChildren();
      $("mlFeatures").append(makeText("p", "Fix the CSV and load it again.", "empty-inline"));
      setMlStatus("Dataset not ready.", "error");
    }
  }

  function makeText(tag, text, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = escapeText(text);
    return node;
  }

  function renderPreview() {
    const table = $("mlPreviewTable");
    table.replaceChildren();
    const headerRow = document.createElement("tr");
    ["#", ...dataset.headers].forEach(label => headerRow.append(makeText("th", label)));
    table.append(headerRow);
    dataset.records.slice(0, 8).forEach((record, index) => {
      const tr = document.createElement("tr");
      tr.append(makeText("td", index + 1));
      dataset.headers.forEach(header => tr.append(makeText("td", record[header])));
      table.append(tr);
    });
    $("mlPreviewCount").textContent = "SHOWING " + Math.min(8, dataset.records.length) + " OF " + dataset.records.length;
  }

  function updateMlControls() {
    if (!dataset) return;
    const target = $("mlTarget");
    const previous = target.value;
    target.replaceChildren();
    dataset.headers.forEach(header => target.add(new Option(header, header)));
    const numericHeaders = dataset.headers.filter(header => isNumericColumn(dataset.records, header));
    const suggested = numericHeaders.includes("exam_score") ? "exam_score" : (numericHeaders[numericHeaders.length - 1] || dataset.headers[dataset.headers.length - 1]);
    target.value = dataset.headers.includes(previous) ? previous : suggested;
    target.disabled = false;
    renderFeatureChoices();
  }

  function renderFeatureChoices() {
    const target = $("mlTarget").value;
    const container = $("mlFeatures");
    container.replaceChildren();
    if (!dataset) return;
    const available = dataset.headers.filter(header => header !== target && isNumericColumn(dataset.records, header));
    if (!available.length) {
      container.append(makeText("p", "No numeric input columns are available for this target.", "empty-inline"));
      $("mlTrainButton").disabled = true;
      return;
    }
    available.forEach(header => {
      const label = document.createElement("label");
      label.className = "feature-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = header;
      input.checked = true;
      input.addEventListener("change", updateTrainButton);
      label.append(input, makeText("span", header));
      container.append(label);
    });
    updateTrainButton();
  }

  function updateTrainButton() {
    const selected = document.querySelectorAll("#mlFeatures input:checked");
    $("mlTrainButton").disabled = !dataset || selected.length === 0;
  }

  $("mlFileInput").addEventListener("change", async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try { loadDataset(file.name, await file.text()); }
    catch (error) { setMlStatus(error.message || "Unable to read the file.", "error"); }
    event.target.value = "";
  });
  $("mlSampleButton").addEventListener("click", () => loadDataset("THURSDAY sample · study performance.csv", SAMPLE_CSV));
  $("mlTarget").addEventListener("change", renderFeatureChoices);
  $("mlTask").addEventListener("change", () => {
    $("mlResultType").textContent = $("mlTask").value === "classification" ? "HELD-OUT CLASSIFICATION" : "HELD-OUT REGRESSION";
    $("mlResults").hidden = true;
    updateTrainButton();
  });
  $("mlResetButton").addEventListener("click", () => {
    lastMlRun = null;
    $("mlResults").hidden = true;
    if (dataset) updateMlControls();
    setMlStatus(dataset ? "Configuration reset. Choose a target and train again." : "Waiting for a dataset.", "");
  });

  function seededShuffle(items, seed) {
    const result = items.slice();
    let state = seed >>> 0;
    function random() {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    }
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function sigmoid(value) {
    const clipped = Math.max(-35, Math.min(35, value));
    return 1 / (1 + Math.exp(-clipped));
  }

  function metricCard(label, value, description) {
    const card = document.createElement("div");
    card.className = "metric-card";
    card.append(makeText("span", label), makeText("strong", value), makeText("small", description));
    return card;
  }

  function trainMlModel() {
    if (!dataset) return;
    const task = $("mlTask").value;
    const target = $("mlTarget").value;
    const features = Array.from(document.querySelectorAll("#mlFeatures input:checked")).map(input => input.value);
    if (!target || !features.length) { setMlStatus("Choose a target and at least one input feature.", "error"); return; }
    const rows = dataset.records.map(record => ({
      x: features.map(feature => record[feature] === "" ? NaN : Number(record[feature])),
      rawY: record[target]
    })).filter(row => row.rawY !== "" && row.x.every(Number.isFinite));
    if (rows.length < 8) { setMlStatus("At least 8 complete rows are needed for a training and test split.", "error"); return; }
    if (features.length > 12) { setMlStatus("Choose 12 or fewer numeric input features for this browser trainer.", "error"); return; }

    let labels = [];
    let yValues = [];
    if (task === "regression") {
      if (!rows.every(row => Number.isFinite(Number(row.rawY)))) {
        setMlStatus("Regression needs a numeric target column. Choose another target or select classification.", "error");
        return;
      }
      yValues = rows.map(row => Number(row.rawY));
    } else {
      labels = Array.from(new Set(rows.map(row => row.rawY))).sort((a, b) => a.localeCompare(b));
      if (labels.length !== 2) {
        setMlStatus("Binary classification needs exactly two different target classes in the selected rows.", "error");
        return;
      }
      yValues = rows.map(row => labels.indexOf(row.rawY));
    }

    const indices = seededShuffle(rows.map((_, index) => index), 417);
    const testCount = Math.max(2, Math.min(rows.length - 4, Math.round(rows.length * Number($("mlSplit").value))));
    const testIndices = indices.slice(0, testCount);
    const trainIndices = indices.slice(testCount);
    if (task === "classification") {
      const trainClasses = new Set(trainIndices.map(index => yValues[index]));
      const testClasses = new Set(testIndices.map(index => yValues[index]));
      if (trainClasses.size !== 2 || testClasses.size !== 2) {
        setMlStatus("The split needs both classes in the training and test rows. Add more examples of each class or choose a different split.", "error");
        return;
      }
    }
    const xMean = features.map((_, j) => trainIndices.reduce((sum, index) => sum + rows[index].x[j], 0) / trainIndices.length);
    const xScale = features.map((_, j) => {
      const variance = trainIndices.reduce((sum, index) => sum + Math.pow(rows[index].x[j] - xMean[j], 2), 0) / trainIndices.length;
      return Math.sqrt(variance) || 1;
    });
    const transform = row => row.x.map((value, j) => (value - xMean[j]) / xScale[j]);
    const trainX = trainIndices.map(index => transform(rows[index]));
    const testX = testIndices.map(index => transform(rows[index]));
    const trainY = trainIndices.map(index => yValues[index]);
    const testY = testIndices.map(index => yValues[index]);
    const weights = new Array(features.length).fill(0);
    let bias = 0;
    let loss = 0;

    if (task === "regression") {
      const yMean = trainY.reduce((sum, value) => sum + value, 0) / trainY.length;
      const yScale = Math.sqrt(trainY.reduce((sum, value) => sum + Math.pow(value - yMean, 2), 0) / trainY.length) || 1;
      const normalY = trainY.map(value => (value - yMean) / yScale);
      const learningRate = 0.035;
      for (let epoch = 0; epoch < 850; epoch += 1) {
        const gradW = new Array(features.length).fill(0);
        let gradB = 0;
        loss = 0;
        for (let i = 0; i < trainX.length; i += 1) {
          let prediction = bias;
          for (let j = 0; j < weights.length; j += 1) prediction += weights[j] * trainX[i][j];
          const error = prediction - normalY[i];
          loss += error * error;
          gradB += error;
          for (let j = 0; j < weights.length; j += 1) gradW[j] += error * trainX[i][j];
        }
        bias -= learningRate * gradB / trainX.length;
        for (let j = 0; j < weights.length; j += 1) weights[j] -= learningRate * gradW[j] / trainX.length;
        loss /= trainX.length;
      }
      const predictions = testX.map(row => (bias + row.reduce((sum, value, j) => sum + value * weights[j], 0)) * yScale + yMean);
      const residuals = predictions.map((prediction, i) => prediction - testY[i]);
      const rmse = Math.sqrt(residuals.reduce((sum, value) => sum + value * value, 0) / residuals.length);
      const mae = residuals.reduce((sum, value) => sum + Math.abs(value), 0) / residuals.length;
      const testMean = testY.reduce((sum, value) => sum + value, 0) / testY.length;
      const total = testY.reduce((sum, value) => sum + Math.pow(value - testMean, 2), 0);
      const r2 = total === 0 ? NaN : 1 - residuals.reduce((sum, value) => sum + value * value, 0) / total;
      const coefficients = features.map((feature, j) => ({ feature, value: weights[j] * yScale / xScale[j] })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
      const intercept = yMean + bias * yScale - coefficients.reduce((sum, item) => {
        const index = features.indexOf(item.feature);
        return sum + item.value * xMean[index];
      }, 0);
      lastMlRun = { task, target, features, trainCount: trainX.length, testCount: testX.length, predictions, actual: testY, labels: [], metrics: [["RMSE", rmse.toFixed(3), "Lower is better"], ["MAE", mae.toFixed(3), "Average absolute error"], ["R²", Number.isFinite(r2) ? r2.toFixed(3) : "N/A", "Variance explained"]], coefficients, intercept, loss };
    } else {
      const learningRate = 0.045;
      for (let epoch = 0; epoch < 1000; epoch += 1) {
        const gradW = new Array(features.length).fill(0);
        let gradB = 0;
        loss = 0;
        for (let i = 0; i < trainX.length; i += 1) {
          const z = bias + trainX[i].reduce((sum, value, j) => sum + value * weights[j], 0);
          const prediction = sigmoid(z);
          const error = prediction - trainY[i];
          loss += -(trainY[i] * Math.log(Math.max(prediction, 1e-12)) + (1 - trainY[i]) * Math.log(Math.max(1 - prediction, 1e-12)));
          gradB += error;
          for (let j = 0; j < weights.length; j += 1) gradW[j] += error * trainX[i][j];
        }
        bias -= learningRate * gradB / trainX.length;
        for (let j = 0; j < weights.length; j += 1) weights[j] -= learningRate * gradW[j] / trainX.length;
        loss /= trainX.length;
      }
      const probabilities = testX.map(row => sigmoid(bias + row.reduce((sum, value, j) => sum + value * weights[j], 0)));
      const predictions = probabilities.map(value => value >= 0.5 ? 1 : 0);
      const tp = predictions.reduce((sum, value, i) => sum + (value === 1 && testY[i] === 1 ? 1 : 0), 0);
      const tn = predictions.reduce((sum, value, i) => sum + (value === 0 && testY[i] === 0 ? 1 : 0), 0);
      const fp = predictions.reduce((sum, value, i) => sum + (value === 1 && testY[i] === 0 ? 1 : 0), 0);
      const fn = predictions.reduce((sum, value, i) => sum + (value === 0 && testY[i] === 1 ? 1 : 0), 0);
      const accuracy = (tp + tn) / predictions.length;
      const precision = tp + fp ? tp / (tp + fp) : 0;
      const recall = tp + fn ? tp / (tp + fn) : 0;
      const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0;
      const coefficients = features.map((feature, j) => ({ feature, value: weights[j] / xScale[j] })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
      lastMlRun = { task, target, features, trainCount: trainX.length, testCount: testX.length, predictions: predictions.map(value => labels[value]), actual: testY.map(value => labels[value]), labels, metrics: [["Accuracy", (accuracy * 100).toFixed(1) + "%", "Correct test predictions"], ["Precision", precision.toFixed(3), "Positive class · " + labels[1]], ["Recall / F1", recall.toFixed(3) + " / " + f1.toFixed(3), "Recall and F1 score"]], coefficients, intercept: bias, loss, confusion: { tp, tn, fp, fn } };
    }
    renderMlResults();
    setMlStatus("Training complete. Results below use " + lastMlRun.testCount + " held-out test rows.", "success");
  }

  function renderMlResults() {
    const run = lastMlRun;
    if (!run) return;
    $("mlResults").hidden = false;
    $("mlResultType").textContent = run.task === "regression" ? "HELD-OUT REGRESSION" : "HELD-OUT CLASSIFICATION";
    $("mlMetrics").replaceChildren();
    run.metrics.forEach(metric => $("mlMetrics").append(metricCard(metric[0], metric[1], metric[2])));
    const summary = $("mlModelSummary");
    summary.replaceChildren();
    [
      "Algorithm: " + (run.task === "regression" ? "Linear regression" : "Logistic regression"),
      "Target: " + run.target,
      "Input features: " + run.features.join(", "),
      "Training rows: " + run.trainCount + " · Test rows: " + run.testCount,
      "Final training loss: " + run.loss.toFixed(5),
      run.task === "classification" ? "Class 0: " + run.labels[0] + " · Class 1: " + run.labels[1] : "Intercept: " + run.intercept.toFixed(4)
    ].forEach(line => summary.append(makeText("div", line)));
    if (run.confusion) {
      const c = run.confusion;
      summary.append(makeText("div", "Confusion matrix · TN " + c.tn + " · FP " + c.fp + " · FN " + c.fn + " · TP " + c.tp));
    }
    const coefficients = $("mlCoefficients");
    coefficients.replaceChildren();
    const max = Math.max(1e-9, ...run.coefficients.map(item => Math.abs(item.value)));
    run.coefficients.forEach(item => {
      const row = document.createElement("div");
      row.className = "coefficient-row";
      row.append(makeText("span", item.feature));
      const track = document.createElement("span");
      track.className = "coefficient-track";
      const fill = document.createElement("i");
      fill.style.width = Math.max(2, Math.abs(item.value) / max * 100) + "%";
      track.append(fill);
      row.append(track, makeText("span", item.value.toFixed(3), "coefficient-value"));
      coefficients.append(row);
    });
    const table = $("mlPredictions");
    table.replaceChildren();
    const header = document.createElement("tr");
    ["ROW", "ACTUAL", "PREDICTED", "ERROR"].forEach(value => header.append(makeText("th", value)));
    table.append(header);
    run.predictions.slice(0, 24).forEach((prediction, index) => {
      const tr = document.createElement("tr");
      const error = run.task === "regression" ? (prediction - run.actual[index]).toFixed(3) : (prediction === run.actual[index] ? "Correct" : "Incorrect");
      [index + 1, run.actual[index], typeof prediction === "number" ? prediction.toFixed(3) : prediction, error].forEach(value => tr.append(makeText("td", value)));
      table.append(tr);
    });
    $("mlPredictionCount").textContent = "SHOWING " + Math.min(24, run.predictions.length) + " OF " + run.predictions.length + " TEST ROWS";
    $("mlResults").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  $("mlTrainButton").addEventListener("click", () => {
    try {
      setMlStatus("Training model in this browser…", "");
      trainMlModel();
    } catch (error) {
      setMlStatus(error.message || "The model could not be trained.", "error");
    }
  });

  function makeRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function makeDeepDataset(problem) {
    const random = makeRandom(20261205);
    const points = [];
    for (let i = 0; i < 320; i += 1) {
      const x = random() * 2 - 1;
      const y = random() * 2 - 1;
      let label = 0;
      if (problem === "xor") label = ((x > 0) !== (y > 0)) ? 1 : 0;
      else if (problem === "circle") label = (Math.sqrt(x * x + y * y) < 0.57) ? 1 : 0;
      else label = (x + y > 0.08) ? 1 : 0;
      points.push({ x: [x, y], y: label });
    }
    const shuffled = seededShuffle(points, 191);
    return { train: shuffled.slice(0, 250), test: shuffled.slice(250) };
  }

  function createNetwork(hiddenSizes, seed) {
    const random = makeRandom(seed);
    const sizes = [2, ...hiddenSizes, 1];
    const weights = [];
    const biases = [];
    for (let layer = 0; layer < sizes.length - 1; layer += 1) {
      const inputSize = sizes[layer], outputSize = sizes[layer + 1];
      const scale = Math.sqrt(2 / (inputSize + outputSize));
      const matrix = Array.from({ length: inputSize }, () => Array.from({ length: outputSize }, () => (random() * 2 - 1) * scale));
      weights.push(matrix);
      biases.push(new Array(outputSize).fill(0));
    }
    return { sizes, weights, biases };
  }

  function networkForward(network, input) {
    const activations = [input];
    for (let layer = 0; layer < network.weights.length; layer += 1) {
      const previous = activations[layer];
      const output = network.biases[layer].map((bias, j) => {
        let value = bias;
        for (let i = 0; i < previous.length; i += 1) value += previous[i] * network.weights[layer][i][j];
        return layer === network.weights.length - 1 ? sigmoid(value) : Math.tanh(value);
      });
      activations.push(output);
    }
    return { output: activations[activations.length - 1][0], activations };
  }

  function trainDeepNetwork() {
    const problem = $("dlProblem").value;
    const hiddenSizes = $("dlArchitecture").value.split(",").map(Number);
    const epochs = Number($("dlEpochs").value);
    const learningRate = Number($("dlRate").value);
    const data = makeDeepDataset(problem);
    const network = createNetwork(hiddenSizes, 731);
    const losses = [];
    const trainOrder = data.train.map((_, index) => index);
    for (let epoch = 0; epoch < epochs; epoch += 1) {
      const order = seededShuffle(trainOrder, 9000 + epoch);
      for (const index of order) {
        const sample = data.train[index];
        const result = networkForward(network, sample.x);
        let delta = [result.output - sample.y];
        for (let layer = network.weights.length - 1; layer >= 0; layer -= 1) {
          const previous = result.activations[layer];
          let previousDelta = null;
          if (layer > 0) {
            previousDelta = new Array(previous.length).fill(0);
            for (let i = 0; i < previous.length; i += 1) {
              let sum = 0;
              for (let j = 0; j < delta.length; j += 1) sum += network.weights[layer][i][j] * delta[j];
              previousDelta[i] = sum * (1 - previous[i] * previous[i]);
            }
          }
          for (let i = 0; i < previous.length; i += 1) {
            for (let j = 0; j < delta.length; j += 1) {
              network.weights[layer][i][j] -= learningRate * previous[i] * delta[j];
            }
          }
          for (let j = 0; j < delta.length; j += 1) network.biases[layer][j] -= learningRate * delta[j];
          if (previousDelta) delta = previousDelta;
        }
      }
      let epochLoss = 0;
      for (const sample of data.train) {
        const prediction = networkForward(network, sample.x).output;
        epochLoss += -(sample.y * Math.log(Math.max(prediction, 1e-12)) + (1 - sample.y) * Math.log(Math.max(1 - prediction, 1e-12)));
      }
      losses.push(epochLoss / data.train.length);
    }
    const correct = data.test.reduce((sum, sample) => {
      const prediction = networkForward(network, sample.x).output >= 0.5 ? 1 : 0;
      return sum + (prediction === sample.y ? 1 : 0);
    }, 0);
    lastDlRun = { problem, hiddenSizes, epochs, learningRate, network, losses, accuracy: correct / data.test.length, trainCount: data.train.length, testCount: data.test.length, data };
    drawBoundary(lastDlRun);
    drawLoss(lastDlRun);
    $("dlMetrics").replaceChildren(
      metricCard("ARCHITECTURE", "2 → " + hiddenSizes.join(" → ") + " → 1", "Input · hidden layers · output"),
      metricCard("TEST ACCURACY", (lastDlRun.accuracy * 100).toFixed(1) + "%", data.test.length + " unseen synthetic points"),
      metricCard("FINAL LOSS", losses[losses.length - 1].toFixed(4), epochs + " training epochs")
    );
    $("dlStatus").textContent = "Training complete. " + problemLabel(problem) + " · " + epochs + " epochs · no external service used.";
    $("dlStatus").dataset.state = "success";
  }

  function problemLabel(problem) {
    return problem === "xor" ? "XOR" : problem === "circle" ? "Concentric circles" : "Linear boundary";
  }

  function drawBoundary(run) {
    const canvas = $("dlBoundary");
    const context = canvas.getContext("2d");
    const width = canvas.width, height = canvas.height;
    const step = 5;
    for (let py = 0; py < height; py += step) {
      for (let px = 0; px < width; px += step) {
        const x = (px / width) * 2 - 1;
        const y = 1 - (py / height) * 2;
        const score = networkForward(run.network, [x, y]).output;
        const alpha = 0.1 + Math.abs(score - 0.5) * 0.55;
        context.fillStyle = score >= 0.5 ? "rgba(75,190,205," + alpha + ")" : "rgba(204,153,91," + alpha + ")";
        context.fillRect(px, py, step, step);
      }
    }
    context.strokeStyle = "rgba(163,195,211,.17)";
    context.lineWidth = 1;
    context.strokeRect(0.5, 0.5, width - 1, height - 1);
    run.data.test.forEach(point => {
      const px = (point.x[0] + 1) * 0.5 * width;
      const py = (1 - point.x[1]) * 0.5 * height;
      context.beginPath();
      context.arc(px, py, 4, 0, Math.PI * 2);
      context.fillStyle = point.y ? "#a3f2f0" : "#f1c987";
      context.fill();
      context.strokeStyle = "rgba(5,14,23,.8)";
      context.lineWidth = 1;
      context.stroke();
    });
  }

  function drawLoss(run) {
    const canvas = $("dlLoss");
    const context = canvas.getContext("2d");
    const width = canvas.width, height = canvas.height;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#07111c";
    context.fillRect(0, 0, width, height);
    const pad = { left: 54, right: 22, top: 18, bottom: 34 };
    const maxLoss = Math.max(0.2, ...run.losses) * 1.08;
    context.strokeStyle = "rgba(129,163,184,.18)";
    context.fillStyle = "#7c97a9";
    context.font = "16px DM Sans, sans-serif";
    for (let i = 0; i <= 4; i += 1) {
      const y = pad.top + (height - pad.top - pad.bottom) * i / 4;
      context.beginPath(); context.moveTo(pad.left, y); context.lineTo(width - pad.right, y); context.stroke();
      context.fillText((maxLoss * (1 - i / 4)).toFixed(2), 8, y + 5);
    }
    context.strokeStyle = "#82e0e9";
    context.lineWidth = 3;
    context.beginPath();
    run.losses.forEach((loss, index) => {
      const x = pad.left + (width - pad.left - pad.right) * index / Math.max(1, run.losses.length - 1);
      const y = pad.top + (height - pad.top - pad.bottom) * (1 - loss / maxLoss);
      if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
    });
    context.stroke();
    context.fillStyle = "#809bad";
    context.font = "15px DM Sans, sans-serif";
    context.fillText("EPOCH", width - 68, height - 9);
    context.fillText("LOSS", 9, 14);
  }

  function resetDeepLearning() {
    lastDlRun = null;
    const ctx = $("dlBoundary").getContext("2d");
    ctx.clearRect(0, 0, $("dlBoundary").width, $("dlBoundary").height);
    const loss = $("dlLoss").getContext("2d");
    loss.clearRect(0, 0, $("dlLoss").width, $("dlLoss").height);
    $("dlMetrics").replaceChildren(metricCard("NETWORK", "Not trained", "Configure an experiment above"));
    $("dlStatus").textContent = "Choose a learning problem and train the network.";
    $("dlStatus").dataset.state = "";
  }
  $("dlTrainButton").addEventListener("click", () => {
    try {
      $("dlStatus").textContent = "Training neural network with backpropagation…";
      $("dlStatus").dataset.state = "";
      trainDeepNetwork();
    } catch (error) {
      $("dlStatus").textContent = error.message || "The network could not be trained.";
      $("dlStatus").dataset.state = "error";
    }
  });
  $("dlResetButton").addEventListener("click", resetDeepLearning);
  resetDeepLearning();

  function countMatches(source, regex) {
    const matches = source.match(regex);
    return matches ? matches.length : 0;
  }

  function unique(values) {
    return Array.from(new Set(values.filter(Boolean)));
  }

  function detectLanguage(source, name) {
    const extension = String(name || "").split(".").pop().toLowerCase();
    const map = {js:"JavaScript",mjs:"JavaScript",cjs:"JavaScript",ts:"TypeScript",tsx:"TSX / React",jsx:"JSX / React",py:"Python",html:"HTML",css:"CSS",json:"JSON",md:"Markdown",java:"Java",c:"C",h:"C / Header",cpp:"C++",hpp:"C++ / Header",cs:"C#",go:"Go",rs:"Rust",php:"PHP",xml:"XML",yaml:"YAML",yml:"YAML",sh:"Shell",sql:"SQL",txt:"Plain text"};
    if (map[extension]) return map[extension];
    if (/^\s*def\s+\w+/m.test(source)) return "Python";
    if (/^\s*import\s+.*from\s+['"]/m.test(source) || /=>/.test(source)) return "JavaScript / TypeScript";
    if (/<[a-z][\s\S]*>/i.test(source)) return "HTML / XML";
    return "Unknown or plain text";
  }

  function extractSymbols(source) {
    const functions = [];
    const classes = [];
    const patterns = [
      /(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g,
      /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/g,
      /^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/gm
    ];
    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(source)) !== null) functions.push(match[1]);
    });
    let match;
    const classPattern = /^\s*class\s+([A-Za-z_$][\w$]*)/gm;
    while ((match = classPattern.exec(source)) !== null) classes.push(match[1]);
    return { functions: unique(functions), classes: unique(classes) };
  }

  function extractDependencies(source) {
    const dependencies = [];
    const patterns = [
      /^\s*import\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/gm,
      /^\s*from\s+([A-Za-z0-9_.]+)\s+import\b/gm,
      /^\s*import\s+([A-Za-z0-9_., ]+)/gm,
      /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
      /#include\s*[<"]([^>"]+)[>"]/g,
      /@import\s+(?:url\()?["']?([^"')\s;]+)/g
    ];
    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(source)) !== null) dependencies.push(match[1].trim());
    });
    return unique(dependencies).slice(0, 60);
  }

  function addReportItem(container, title, detail, tone) {
    const item = document.createElement("div");
    item.className = "report-item";
    if (tone) item.dataset.tone = tone;
    item.append(makeText("strong", title));
    if (detail) item.append(makeText("small", detail));
    container.append(item);
  }

  function analyseSource() {
    const source = $("reverseCodeInput").value;
    if (!source.trim()) {
      $("reverseStatus").textContent = "Add source text or open a source file first.";
      $("reverseStatus").dataset.state = "error";
      return;
    }
    if (source.length > 80000) {
      $("reverseStatus").textContent = "This source is larger than the 80,000 character limit.";
      $("reverseStatus").dataset.state = "error";
      return;
    }
    const name = $("reverseFileName").textContent === "NO FILE SELECTED" ? "pasted-source.txt" : $("reverseFileName").textContent;
    const language = detectLanguage(source, name);
    const lines = source.split(/\r\n|\r|\n/);
    const symbols = extractSymbols(source);
    const dependencies = extractDependencies(source);
    const endpoints = unique(Array.from(source.matchAll(/https?:\/\/[^\s"'<>)}\]]+/g), match => {
      try { return new URL(match[0].replace(/[),.;]+$/, "")).hostname; } catch (_) { return ""; }
    })).slice(0, 20);
    const functionCount = symbols.functions.length;
    const classCount = symbols.classes.length;
    const requestCount = countMatches(source, /\bfetch\s*\(|\baxios(?:\.\w+)?\s*\(|\bhttps?\.request\s*\(/g);
    const eventCount = countMatches(source, /\baddEventListener\s*\(/g);
    const selectorCount = countMatches(source, /\b(?:getElementById|querySelector(?:All)?)\s*\(/g);
    const storageNames = ["localStorage", "sessionStorage", "indexedDB", "document.cookie"].filter(value => source.includes(value));
    const exportsCount = countMatches(source, /^\s*export\s+(?:default\s+)?/gm);
    const commentCount = countMatches(source, /^\s*(?:\/\/|#|\/\*|\*|<!--)/gm);
    const reviewPatterns = [
      ["Dynamic code evaluation", /\beval\s*\(|\bnew\s+Function\s*\(/g, "Review how code strings are constructed and whether they are trusted."],
      ["HTML injection surface", /\.innerHTML\s*=/g, "Check whether inserted markup is built from untrusted input."],
      ["Process or shell execution", /\b(?:child_process|subprocess|os\.system|execSync|spawnSync)\b/g, "Check the command arguments, permissions and input validation."],
      ["File system writes", /\b(?:writeFile|writeFileSync|open\s*\([^)]*['"]w|FileOutputStream)\b/g, "Check which paths can be written and who controls them."],
      ["Credential-like assignment", /\b(?:api[_-]?key|client[_-]?secret|password|access[_-]?token)\b\s*[:=]\s*["'][^"']{8,}["']/gi, "A value may be embedded in source. Inspect privately; this report never prints the matched value."]
    ];
    const reviewFindings = reviewPatterns.map(item => ({ name: item[0], count: countMatches(source, item[1]), guidance: item[2] })).filter(item => item.count > 0);
    const architecture = [];
    if (requestCount) architecture.push(["Network activity references", requestCount + " request-related call(s) were found."]);
    if (eventCount) architecture.push(["Event-driven behaviour", eventCount + " event listener(s) were found."]);
    if (selectorCount) architecture.push(["DOM access", selectorCount + " document lookup(s) were found."]);
    if (storageNames.length) architecture.push(["Browser or application storage", storageNames.join(", ") + " are referenced."]);
    if (exportsCount) architecture.push(["Module exports", exportsCount + " export statement(s) were found."]);
    if (/createRoot\s*\(|ReactDOM|from\s+["']react["']/.test(source)) architecture.push(["React UI", "React component or root-rendering references detected."]);
    if (/FastAPI\s*\(|from\s+fastapi|Flask\s*\(/.test(source)) architecture.push(["Python web service", "FastAPI or Flask application references detected."]);
    if (/express\s*\(|from\s+["']express["']/.test(source)) architecture.push(["Express service", "Express application references detected."]);
    if (/createClient\s*\(|supabase/i.test(source)) architecture.push(["Supabase integration", "Supabase client or service references detected."]);
    if (/sqlite|postgres|mysql|mongodb|mongoose/i.test(source)) architecture.push(["Data layer", "Database or data-access references detected."]);
    if (!architecture.length) architecture.push(["No obvious framework pattern", "The source may be a small script, a module, or a file that delegates its work elsewhere."]);
    $("reverseResults").hidden = false;
    $("reverseMetrics").replaceChildren(
      metricCard("LANGUAGE", language, "Detected from the file name and source patterns"),
      metricCard("LINES", lines.length.toLocaleString(), "Source lines"),
      metricCard("FUNCTIONS", functionCount.toString(), "Named or assigned functions"),
      metricCard("CLASSES", classCount.toString(), "Class declarations")
    );
    const symbolList = $("reverseSymbols");
    symbolList.replaceChildren();
    addReportItem(symbolList, "Functions", symbols.functions.length ? symbols.functions.join(" · ") : "No common function declaration pattern found.");
    addReportItem(symbolList, "Classes", symbols.classes.length ? symbols.classes.join(" · ") : "No class declaration pattern found.");
    addReportItem(symbolList, "Comments", commentCount + " comment-like line(s) detected.");
    const dependencyList = $("reverseDependencies");
    dependencyList.replaceChildren();
    addReportItem(dependencyList, "Imports / includes", dependencies.length ? dependencies.join(" · ") : "No import or include statement detected.", dependencies.length ? "" : "good");
    addReportItem(dependencyList, "External hostnames", endpoints.length ? endpoints.join(" · ") : "No literal HTTP(S) host reference detected.");
    addReportItem(dependencyList, "Module exports", exportsCount + " export statement(s) detected.");
    const architectureList = $("reverseArchitecture");
    architectureList.replaceChildren();
    architecture.forEach(item => addReportItem(architectureList, item[0], item[1]));
    const reviewList = $("reverseReview");
    reviewList.replaceChildren();
    if (!reviewFindings.length) addReportItem(reviewList, "No listed review pattern found", "This is not proof that the source is secure or free of risky behaviour.", "good");
    reviewFindings.forEach(item => addReportItem(reviewList, item.name + " · " + item.count + " match(es)", item.guidance, "warn"));
    if (requestCount) addReportItem(reviewList, "Network calls", requestCount + " call pattern(s) found. Check destinations, data sent and error handling.");
    $("reverseStatus").textContent = "Static analysis complete · " + language + " · source was not executed or uploaded.";
    $("reverseStatus").dataset.state = "success";
    $("reverseResults").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  $("reverseFileInput").addEventListener("change", async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const allowed = /\.(js|mjs|cjs|ts|tsx|jsx|py|html|css|json|md|txt|java|c|h|cpp|hpp|cs|go|rs|php|xml|ya?ml|sh|sql)$/i.test(file.name);
    if (!allowed) {
      $("reverseStatus").textContent = "Choose a supported text source file. Binary files are not executed or decoded by this tool.";
      $("reverseStatus").dataset.state = "error";
      event.target.value = "";
      return;
    }
    if (file.size > 200000) {
      $("reverseStatus").textContent = "This file is larger than the 200 KB source-inspection limit.";
      $("reverseStatus").dataset.state = "error";
      event.target.value = "";
      return;
    }
    try {
      const text = await file.text();
      $("reverseCodeInput").value = text;
      $("reverseFileName").textContent = file.name;
      updateReverseCount();
      $("reverseStatus").textContent = "Loaded " + file.name + " locally. Select Analyse source when ready.";
      $("reverseStatus").dataset.state = "success";
    } catch (_) {
      $("reverseStatus").textContent = "The file could not be read as text.";
      $("reverseStatus").dataset.state = "error";
    }
    event.target.value = "";
  });

  function updateReverseCount() {
    $("reverseCharCount").textContent = $("reverseCodeInput").value.length.toLocaleString() + " / 80,000";
  }
  $("reverseCodeInput").addEventListener("input", updateReverseCount);
  $("reverseAnalyzeButton").addEventListener("click", analyseSource);
  $("reverseClearButton").addEventListener("click", () => {
    $("reverseCodeInput").value = "";
    $("reverseFileName").textContent = "NO FILE SELECTED";
    $("reverseResults").hidden = true;
    updateReverseCount();
    $("reverseStatus").textContent = "Source cleared. Nothing was uploaded.";
    $("reverseStatus").dataset.state = "";
  });
  $("reverseSampleButton").addEventListener("click", () => {
    $("reverseFileName").textContent = "example-module.js";
    $("reverseCodeInput").value = "import { createClient } from 'some-data-client';\n\nconst cache = new Map();\n\nexport class StudyPlanner {\n  constructor(store) {\n    this.store = store;\n  }\n\n  async loadLessons() {\n    const response = await fetch('/api/lessons');\n    return response.json();\n  }\n\n  saveProgress(id, progress) {\n    cache.set(id, progress);\n    document.querySelector('#progress').textContent = String(progress);\n  }\n}\n\nexport function calculateAverage(values) {\n  return values.reduce((total, value) => total + value, 0) / values.length;\n}\n";
    updateReverseCount();
    $("reverseStatus").textContent = "Sample source loaded. Analyse it to see the report.";
    $("reverseStatus").dataset.state = "success";
  });

  updateReverseCount();
  loadDataset("THURSDAY sample · study performance.csv", SAMPLE_CSV);
  window.THURSDAY_STUDIO_GET_DATASET = () => dataset;
})();