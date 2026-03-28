"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function readArg(name, fallback) {
  const prefix = `--${name}=`;
  const match = process.argv.find((item) => item.indexOf(prefix) === 0);
  return match ? match.slice(prefix.length) : fallback;
}

function parseBooleanArg(name, fallback) {
  const value = readArg(name, "");
  if (!value) {
    return fallback;
  }
  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "y"].includes(normalized)) {
    return true;
  }
  if (["0", "false", "no", "n"].includes(normalized)) {
    return false;
  }
  return fallback;
}

function sanitizePrefix(value) {
  return String(value || "IELTS")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12) || "IELTS";
}

function randomBlock(length) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(length * 2);
  let output = "";

  for (let index = 0; index < bytes.length && output.length < length; index += 1) {
    output += alphabet[bytes[index] % alphabet.length];
  }

  return output;
}

function buildInviteCode(prefix, index) {
  const serial = String(index + 1).padStart(3, "0");
  return `${prefix}${serial}${randomBlock(4)}`;
}

function buildInviteDoc(code, maxUses, singleUse, batchTag, createdAt) {
  return {
    code,
    codeNormalized: code,
    available: true,
    status: "active",
    maxUses,
    usedCount: 0,
    usedOpenids: [],
    lastUsedAt: 0,
    assignedTo: "",
    sentAt: 0,
    note: "",
    codeType: singleUse ? "single" : "shared",
    batchTag,
    createdAt
  };
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function main() {
  const count = Math.max(1, Number(readArg("count", 10)) || 10);
  const prefix = sanitizePrefix(readArg("prefix", "IELTS"));
  const singleUse = parseBooleanArg("singleUse", true);
  const maxUses = Math.max(
    1,
    Number(readArg("maxUses", singleUse ? 1 : 10)) || (singleUse ? 1 : 10)
  );
  const batchTag =
    sanitizePrefix(readArg("batchTag", `${prefix}-BATCH`)).slice(0, 20);
  const outputDir = path.join(process.cwd(), "scripts", "invite-code-export");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outputPath = path.join(outputDir, `invite-codes-${timestamp}.json`);
  const outputJsonlPath = path.join(outputDir, `invite-codes-${timestamp}.jsonl`);
  const outputLinesJsonPath = path.join(outputDir, `invite-codes-${timestamp}.lines.json`);
  const codesOnlyPath = path.join(outputDir, `invite-codes-${timestamp}.txt`);
  const createdAt = Date.now();

  const docs = Array.from({ length: count }, (_, index) => {
    const code = buildInviteCode(prefix, index);
    return buildInviteDoc(code, maxUses, singleUse, batchTag, createdAt);
  });

  ensureDir(outputDir);
  fs.writeFileSync(outputPath, JSON.stringify(docs, null, 2), "utf8");
  fs.writeFileSync(outputJsonlPath, `${docs.map((item) => JSON.stringify(item)).join("\n")}\n`, "utf8");
  fs.writeFileSync(
    outputLinesJsonPath,
    `${docs.map((item) => JSON.stringify(item)).join("\n")}\n`,
    "utf8"
  );
  fs.writeFileSync(codesOnlyPath, `${docs.map((item) => item.code).join("\n")}\n`, "utf8");

  console.log(`Generated ${docs.length} invite codes.`);
  console.log(`maxUses per code: ${maxUses}`);
  console.log(`singleUse policy: ${singleUse ? "enabled" : "disabled"}`);
  console.log(`batchTag: ${batchTag}`);
  console.log(`Output: ${outputPath}`);
  console.log(`Jsonl : ${outputJsonlPath}`);
  console.log(`Lines : ${outputLinesJsonPath}`);
  console.log(`Codes : ${codesOnlyPath}`);
  console.log("");
  console.log("First 5 codes:");
  docs.slice(0, 5).forEach((item) => {
    console.log(`- ${item.code}`);
  });
}

main();
