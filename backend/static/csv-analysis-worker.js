"use strict";

const CHUNK_BYTES = 1024 * 1024;
const MAX_COLUMNS = 8000;
const CHART_COLUMNS = 5;
const CHART_POINTS = 240;
const ANALYSIS_SAMPLE_ROWS = 800;
const RELATIONSHIP_COLUMN_LIMIT = 40;
const RELATIONSHIP_MAX_COLUMNS = 12;
const QUANTILE_SAMPLE_LIMIT = 512;

function sampleQuantile(sorted, proportion) {
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * proportion;
  const lower = Math.floor(position), upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function isDateLike(value) {
  const s = String(value || "").trim();
  if (!s) return false;
  return /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s)
    || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(s)
    || /^\d{4}-\d{2}$/.test(s);
}

function makeColumn(name, index) {
  return {
    index, name, nonEmpty: 0, missing: 0, numericCount: 0, textCount: 0,
    mean: 0, m2: 0, m3: 0, m4: 0, min: Infinity, max: -Infinity,
    quantileSample: [], samples: [], charting: false,
  };
}

self.onmessage = async (event) => {
  const { file, jobId } = event.data || {};
  if (!file || typeof file.slice !== "function") {
    self.postMessage({ jobId, error: "The selected file could not be read." });
    return;
  }

  let headers = null;
  let columns = [];
  let row = [];
  let field = "";
  let quoted = false;
  let quotePending = false;
  let lastWasCR = false;
  let rowCount = 0;
  let bytesRead = 0;
  let parseErrors = 0;
  let firstDataRows = 0;
  let dateLikeFirst = 0;
  let chartIndices = [];
  let relationshipRows = [];
  let stopped = false;

  function emitRow() {
    row.push(field);
    field = "";
    if (!row.some((cell) => String(cell).trim() !== "")) {
      row = [];
      return;
    }

    if (!headers) {
      headers = row.map((value, index) => {
        const name = String(value || "").replace(/^\uFEFF/, "").trim();
        return (name || "column_" + (index + 1)).slice(0, 160);
      });
      if (!headers.length || headers.length > MAX_COLUMNS) {
        throw new Error("This CSV has " + headers.length + " columns. The current browser analyser supports up to " + MAX_COLUMNS + ".");
      }
      columns = headers.map(makeColumn);
      row = [];
      return;
    }

    if (row.length > headers.length) parseErrors++;
    rowCount++;
    if (firstDataRows < 100) {
      firstDataRows++;
      if (isDateLike(row[0])) dateLikeFirst++;
    }

    for (let i = 0; i < headers.length; i++) {
      const value = String(row[i] ?? "").trim();
      const column = columns[i];
      if (!value) {
        column.missing++;
        continue;
      }

      column.nonEmpty++;
      const number = Number(value);
      if (Number.isFinite(number)) {
        column.numericCount++;
        const count = column.numericCount;
        const delta = number - column.mean;
        const deltaN = delta / count;
        const deltaN2 = deltaN * deltaN;
        const term1 = delta * deltaN * (count - 1);
        const previousM2 = column.m2;
        column.m4 += term1 * deltaN2 * (count * count - 3 * count + 3)
          + 6 * deltaN2 * previousM2 - 4 * deltaN * column.m3;
        column.m3 += term1 * deltaN * (count - 2) - 3 * deltaN * previousM2;
        column.m2 += term1;
        column.mean += deltaN;
        if (number < column.min) column.min = number;
        if (number > column.max) column.max = number;
        if (column.quantileSample.length < QUANTILE_SAMPLE_LIMIT) {
          column.quantileSample.push(number);
        } else {
          const slot = Math.floor(Math.random() * count);
          if (slot < QUANTILE_SAMPLE_LIMIT) column.quantileSample[slot] = number;
        }

        if (chartIndices.length < CHART_COLUMNS && !column.charting) {
          column.charting = true;
          chartIndices.push(i);
        }
        if (column.charting) {
          const sample = column.samples;
          const point = { index: rowCount, x: row[0] ?? String(rowCount), y: number };
          if (sample.length < CHART_POINTS) {
            sample.push(point);
          } else {
            const slot = Math.floor(Math.random() * count);
            if (slot < CHART_POINTS) sample[slot] = point;
          }
        }
      } else {
        column.textCount++;
      }
    }

    const relationshipRow = [];
    for (let i = 0; i < Math.min(headers.length, RELATIONSHIP_COLUMN_LIMIT); i++) {
      const raw = String(row[i] ?? "").trim();
      const value = Number(raw);
      relationshipRow.push(raw && Number.isFinite(value) ? value : null);
    }
    if (relationshipRows.length < ANALYSIS_SAMPLE_ROWS) {
      relationshipRows.push(relationshipRow);
    } else {
      const slot = Math.floor(Math.random() * rowCount);
      if (slot < ANALYSIS_SAMPLE_ROWS) relationshipRows[slot] = relationshipRow;
    }
    row = [];
  }

  function feed(text) {
    for (let i = 0; i < text.length; i++) {
      let char = text[i];

      if (lastWasCR) {
        lastWasCR = false;
        if (char === "\n") continue;
      }

      if (quotePending) {
        quotePending = false;
        if (char === '"') {
          field += '"';
          continue;
        }
        quoted = false;
        // Re-process this character outside the quoted field.
      }

      if (quoted) {
        if (char === '"') quotePending = true;
        else field += char;
        continue;
      }

      if (char === '"' && field.length === 0) {
        quoted = true;
      } else if (char === ",") {
        row.push(field);
        field = "";
      } else if (char === "\n" || char === "\r") {
        emitRow();
        if (char === "\r") lastWasCR = true;
      } else {
        field += char;
      }
    }
  }

  try {
    const decoder = new TextDecoder("utf-8");
    for (let offset = 0; offset < file.size; offset += CHUNK_BYTES) {
      if (stopped) return;
      const end = Math.min(offset + CHUNK_BYTES, file.size);
      const bytes = await file.slice(offset, end).arrayBuffer();
      bytesRead = end;
      feed(decoder.decode(bytes, { stream: end < file.size }));
      self.postMessage({
        jobId,
        progress: true,
        bytesRead,
        totalBytes: file.size,
        rows: rowCount,
      });
    }
    feed(decoder.decode());
    if (quotePending) {
      quotePending = false;
      quoted = false;
    }
    if (field.length || row.length) emitRow();
    if (!headers) throw new Error("The CSV is empty or has no readable header row.");
    if (!rowCount) throw new Error("The CSV has a header but no data rows.");

    const dateColumn = headers.findIndex((name, index) =>
      index === 0 && (/date|time|timestamp|day/i.test(name) || dateLikeFirst >= Math.max(1, firstDataRows * 0.8))
    );
    const resultColumns = columns.map((column) => {
      const numeric = column.numericCount > 0 && column.numericCount >= column.nonEmpty * 0.8;
      const sortedSample = column.quantileSample.slice().sort((a, b) => a - b);
      const q1 = sampleQuantile(sortedSample, 0.25);
      const median = sampleQuantile(sortedSample, 0.5);
      const q3 = sampleQuantile(sortedSample, 0.75);
      const iqr = q1 !== null && q3 !== null ? q3 - q1 : null;
      const lowerFence = iqr === null ? null : q1 - 1.5 * iqr;
      const upperFence = iqr === null ? null : q3 + 1.5 * iqr;
      const sampledOutliers = iqr === null ? 0 : sortedSample.filter((value) => value < lowerFence || value > upperFence).length;
      const standardDeviation = column.numericCount > 1 ? Math.sqrt(column.m2 / (column.numericCount - 1)) : 0;
      const missingPercent = rowCount ? column.missing / rowCount * 100 : 0;
      const skewness = column.numericCount > 2 && column.m2 > 0
        ? Math.sqrt(column.numericCount) * column.m3 / Math.pow(column.m2, 1.5) : null;
      const excessKurtosis = column.numericCount > 3 && column.m2 > 0
        ? column.numericCount * column.m4 / (column.m2 * column.m2) - 3 : null;
      return {
        name: column.name,
        type: numeric ? "numeric" : (column.numericCount ? "mixed" : "text"),
        nonEmpty: column.nonEmpty,
        missing: column.missing,
        missingPercent: Number(missingPercent.toFixed(3)),
        numericCount: column.numericCount,
        textCount: column.textCount,
        mean: column.numericCount ? Number(column.mean.toFixed(6)) : null,
        stdDev: Number(standardDeviation.toFixed(6)),
        min: column.numericCount ? column.min : null,
        max: column.numericCount ? column.max : null,
        median: median === null ? null : Number(median.toFixed(6)),
        q1: q1 === null ? null : Number(q1.toFixed(6)),
        q3: q3 === null ? null : Number(q3.toFixed(6)),
        iqr: iqr === null ? null : Number(iqr.toFixed(6)),
        p05: sortedSample.length ? Number(sampleQuantile(sortedSample, 0.05).toFixed(6)) : null,
        p95: sortedSample.length ? Number(sampleQuantile(sortedSample, 0.95).toFixed(6)) : null,
        skewness: skewness === null ? null : Number(skewness.toFixed(4)),
        excessKurtosis: excessKurtosis === null ? null : Number(excessKurtosis.toFixed(4)),
        outlierFenceLow: lowerFence === null ? null : Number(lowerFence.toFixed(6)),
        outlierFenceHigh: upperFence === null ? null : Number(upperFence.toFixed(6)),
        sampledOutlierCount: sampledOutliers,
        quantileSampleSize: sortedSample.length,
        coefficientOfVariation: Math.abs(column.mean) > 1e-12 ? Number((standardDeviation / Math.abs(column.mean)).toFixed(4)) : null,
      };
    });

    const numericRelationshipColumns = resultColumns
      .map((column, index) => ({ column, index }))
      .filter((item) => item.index < RELATIONSHIP_COLUMN_LIMIT && item.column.type === "numeric")
      .slice(0, RELATIONSHIP_MAX_COLUMNS);
    const relationships = [];
    for (let i = 0; i < numericRelationshipColumns.length; i++) {
      for (let j = i + 1; j < numericRelationshipColumns.length; j++) {
        const left = numericRelationshipColumns[i], right = numericRelationshipColumns[j];
        let n = 0, sumX = 0, sumY = 0, sumXX = 0, sumYY = 0, sumXY = 0;
        for (const sample of relationshipRows) {
          const x = sample[left.index], y = sample[right.index];
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          n++; sumX += x; sumY += y; sumXX += x * x; sumYY += y * y; sumXY += x * y;
        }
        if (n < 8) continue;
        const covariance = sumXY - sumX * sumY / n;
        const varianceX = sumXX - sumX * sumX / n;
        const varianceY = sumYY - sumY * sumY / n;
        if (!(varianceX > 0) || !(varianceY > 0)) continue;
        const pearsonR = Math.max(-1, Math.min(1, covariance / Math.sqrt(varianceX * varianceY)));
        const slope = covariance / varianceX;
        const intercept = sumY / n - slope * sumX / n;
        relationships.push({
          x: left.column.name,
          y: right.column.name,
          n,
          pearsonR: Number(pearsonR.toFixed(4)),
          rSquared: Number((pearsonR * pearsonR).toFixed(4)),
          slopeYOnX: Number(slope.toFixed(6)),
          intercept: Number(intercept.toFixed(6)),
        });
      }
    }
    relationships.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));
    const charts = chartIndices.map((index) => {
      const column = columns[index];
      const isNumeric = column.nonEmpty > 0 && column.numericCount >= column.nonEmpty * 0.8;
      if (!isNumeric) return null;
      return {
        name: column.name,
        xName: dateColumn >= 0 ? headers[dateColumn] : "Row number",
        points: column.samples
          .sort((a, b) => a.index - b.index)
          .map((point) => ({ x: dateColumn >= 0 ? String(point.x) : point.index, y: point.y, index: point.index })),
      };
    }).filter(Boolean);

    self.postMessage({
      jobId,
      done: true,
      result: {
        fileName: file.name,
        sizeBytes: file.size,
        rowCount,
        columnCount: headers.length,
        columns: resultColumns,
        charts,
        relationships: relationships.slice(0, 24),
        relationshipSampleRows: relationshipRows.length,
        relationshipSampling: rowCount > ANALYSIS_SAMPLE_ROWS ? "reservoir_sample" : "all_rows",
        relationshipColumnScope: "The first 40 source columns were eligible; correlations include up to 12 numeric columns from that range.",
        statisticsMethod: "Mean, sample standard deviation, minimum and maximum are computed over all parsed rows. Median, quartiles, percentiles, skewness and kurtosis use a bounded reservoir sample for large files; outlier counts are sample estimates.",
        dateColumn: dateColumn >= 0 ? headers[dateColumn] : null,
        parseErrors,
        schema: headers,
      },
    });
  } catch (error) {
    self.postMessage({ jobId, error: error?.message || "CSV analysis failed." });
  }
};