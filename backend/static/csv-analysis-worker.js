"use strict";

const CHUNK_BYTES = 1024 * 1024;
const MAX_COLUMNS = 8000;
const CHART_COLUMNS = 5;
const CHART_POINTS = 240;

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
    mean: 0, m2: 0, min: Infinity, max: -Infinity,
    samples: [], charting: false,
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
        column.mean += delta / count;
        column.m2 += delta * (number - column.mean);
        if (number < column.min) column.min = number;
        if (number > column.max) column.max = number;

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
      return {
        name: column.name,
        type: numeric ? "numeric" : (column.numericCount ? "mixed" : "text"),
        nonEmpty: column.nonEmpty,
        missing: column.missing,
        numericCount: column.numericCount,
        textCount: column.textCount,
        mean: column.numericCount ? Number(column.mean.toFixed(6)) : null,
        stdDev: column.numericCount > 1 ? Number(Math.sqrt(column.m2 / (column.numericCount - 1)).toFixed(6)) : 0,
        min: column.numericCount ? column.min : null,
        max: column.numericCount ? column.max : null,
      };
    });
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
        dateColumn: dateColumn >= 0 ? headers[dateColumn] : null,
        parseErrors,
        schema: headers,
      },
    });
  } catch (error) {
    self.postMessage({ jobId, error: error?.message || "CSV analysis failed." });
  }
};