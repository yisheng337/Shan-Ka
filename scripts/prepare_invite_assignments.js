"use strict";

const fs = require("fs");
const path = require("path");

function readArg(name, fallback) {
  const prefix = `--${name}=`;
  const match = process.argv.find((item) => item.indexOf(prefix) === 0);
  return match ? match.slice(prefix.length) : fallback;
}

function normalizeCode(code) {
  return String(code || "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}

function parseCsvLine(line) {
  const fields = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (ch === "\"") {
      if (inQuotes && line[i + 1] === "\"") {
        current += "\"";
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === "," && !inQuotes) {
      fields.push(current);
      current = "";
      continue;
    }

    current += ch;
  }

  fields.push(current);
  return fields.map((item) => String(item || "").trim());
}

function readSourceDocs(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) {
    return [];
  }

  if (raw.startsWith("[")) {
    return JSON.parse(raw);
  }

  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function readAssignments(filePath) {
  const lines = fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return [];
  }

  const header = parseCsvLine(lines[0]).map((item) => item.toLowerCase());
  const codeIndex = header.indexOf("code");
  const assignedToIndex = header.indexOf("assignedto");
  const noteIndex = header.indexOf("note");
  const sentAtIndex = header.indexOf("sentat");

  if (codeIndex < 0 || assignedToIndex < 0) {
    throw new Error("CSV must include header: code,assignedTo");
  }

  return lines.slice(1).map((line) => {
    const fields = parseCsvLine(line);
    return {
      code: normalizeCode(fields[codeIndex]),
      assignedTo: String(fields[assignedToIndex] || "").trim(),
      note: noteIndex >= 0 ? String(fields[noteIndex] || "").trim() : "",
      sentAt: sentAtIndex >= 0 ? String(fields[sentAtIndex] || "").trim() : ""
    };
  });
}

function parseSentAt(input, fallback) {
  const value = String(input || "").trim();
  if (!value) {
    return fallback;
  }

  const asNumber = Number(value);
  if (Number.isFinite(asNumber) && asNumber > 0) {
    return Math.floor(asNumber);
  }

  const parsed = Date.parse(value);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }

  return fallback;
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function pickLatestLinesFile(exportDir) {
  if (!fs.existsSync(exportDir)) {
    return "";
  }

  const files = fs
    .readdirSync(exportDir)
    .filter((name) => name.endsWith(".lines.json"))
    .map((name) => {
      const fullPath = path.join(exportDir, name);
      const stat = fs.statSync(fullPath);
      return { name, fullPath, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  return files[0] ? files[0].fullPath : "";
}

function toCsvSafe(value) {
  const text = String(value || "");
  if (/[,"\n]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

function writeTemplate(sourceDocs, outputPath) {
  const lines = ["code,assignedTo,note,sentAt"];
  sourceDocs.forEach((doc) => {
    lines.push(
      [
        toCsvSafe(doc.code || ""),
        "",
        "",
        ""
      ].join(",")
    );
  });
  fs.writeFileSync(outputPath, `${lines.join("\n")}\n`, "utf8");
}

function main() {
  const exportDir = path.join(process.cwd(), "scripts", "invite-code-export");
  const sourceArg = readArg("source", "");
  const sourcePath = sourceArg || pickLatestLinesFile(exportDir);
  const assignPath = readArg("assign", "");
  const mode = readArg("mode", "apply").toLowerCase();
  const outputPath = readArg(
    "output",
    path.join(
      exportDir,
      `invite-codes-assigned-${new Date().toISOString().replace(/[:.]/g, "-")}.lines.json`
    )
  );

  if (!sourcePath) {
    throw new Error("missing source file. place one *.lines.json in scripts/invite-code-export or pass --source");
  }

  const sourceDocs = readSourceDocs(sourcePath);
  if (!sourceDocs.length) {
    throw new Error("source docs are empty");
  }

  if (mode === "template") {
    ensureDir(path.dirname(outputPath));
    writeTemplate(sourceDocs, outputPath);
    console.log(`Template generated: ${outputPath}`);
    console.log(`Rows: ${sourceDocs.length}`);
    return;
  }

  if (!assignPath) {
    throw new Error("missing --assign=path/to/assignment.csv");
  }

  const assignments = readAssignments(assignPath).filter((row) => row.code);
  const assignMap = new Map(assignments.map((row) => [row.code, row]));
  const now = Date.now();
  const misses = [];
  let updatedCount = 0;

  const updatedDocs = sourceDocs.map((doc) => {
    const code = normalizeCode(doc.codeNormalized || doc.code);
    const hit = assignMap.get(code);

    if (!hit) {
      return doc;
    }

    updatedCount += 1;
    const sentAt = parseSentAt(hit.sentAt, now);
    return {
      ...doc,
      code: doc.code || code,
      codeNormalized: doc.codeNormalized || code,
      assignedTo: hit.assignedTo,
      note: hit.note || "",
      sentAt
    };
  });

  assignMap.forEach((value, code) => {
    const exists = sourceDocs.some(
      (doc) => normalizeCode(doc.codeNormalized || doc.code) === code
    );
    if (!exists) {
      misses.push(value);
    }
  });

  ensureDir(path.dirname(outputPath));
  fs.writeFileSync(
    outputPath,
    `${updatedDocs.map((item) => JSON.stringify(item)).join("\n")}\n`,
    "utf8"
  );

  console.log(`Source : ${sourcePath}`);
  console.log(`Assign : ${assignPath}`);
  console.log(`Output : ${outputPath}`);
  console.log(`Total  : ${sourceDocs.length}`);
  console.log(`Updated: ${updatedCount}`);
  console.log(`Missed : ${misses.length}`);

  if (misses.length) {
    console.log("");
    console.log("Missed codes:");
    misses.slice(0, 20).forEach((item) => {
      console.log(`- ${item.code}`);
    });
  }
}

main();
