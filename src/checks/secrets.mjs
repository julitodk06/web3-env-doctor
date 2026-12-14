import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const IGNORED_DIRS = new Set([".git", "node_modules", "out", "cache", "dist", "lib"]);

const SECRET_RULES = [
  { id: "private-key-assignment", regex: /private[_-]?key\s*[:=]\s*["']?0x[0-9a-fA-F]{64}/i },
  { id: "github-token", regex: /\bgh[opsu]_[A-Za-z0-9]{20,}\b/ },
  { id: "aws-access-key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: "mnemonic-assignment", regex: /\bmnemonic\s*[:=]\s*["']?([a-z]+\s+){11,23}[a-z]+/i },
];

async function walkFiles(dir, out = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        await walkFiles(join(dir, entry.name), out);
      }
    } else if (entry.isFile()) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

/**
 * Scans a workspace directory for unignored `.env` files and high-risk credential patterns
 * without ever echoing secret values.
 * @param {string} targetDir
 */
export async function checkSecretHygiene(targetDir) {
  const files = await walkFiles(targetDir);
  const findings = [];

  for (const filePath of files) {
    const rel = relative(targetDir, filePath).replace(/\\/g, "/");
    const base = rel.split("/").pop() ?? "";

    if (base === ".env" || (base.startsWith(".env.") && !base.endsWith(".example"))) {
      findings.push({ file: rel, rule: "dotenv-file-present" });
      continue;
    }

    if (/\.(png|jpg|jpeg|pdf|zip|woff2?|ico|lock)$/i.test(base)) {
      continue;
    }

    const content = await readFile(filePath, "utf8");
    for (const rule of SECRET_RULES) {
      if (rule.regex.test(content)) {
        findings.push({ file: rel, rule: rule.id });
      }
    }
  }

  if (findings.length > 0) {
    return {
      name: `secret-hygiene (${targetDir})`,
      status: "fail",
      required: true,
      detail: `${findings.length} finding(s): ${findings.map((f) => `${f.file}[${f.rule}]`).join(", ")}`,
      findings,
    };
  }

  return {
    name: `secret-hygiene (${targetDir})`,
    status: "pass",
    required: true,
    detail: `clean (${files.length} files scanned, 0 secret/dotenv issues)`,
    findings: [],
  };
}
