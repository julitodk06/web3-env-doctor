import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * @typedef {Object} CheckResult
 * @property {string} name
 * @property {"pass" | "warn" | "fail"} status
 * @property {boolean} required
 * @property {string} detail
 */

async function probeBinary(cmd, args = ["--version"]) {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, {
      timeout: 5000,
      windowsHide: true,
    });
    const firstLine = (stdout || stderr || "").trim().split(/\r?\n/)[0] ?? "";
    return { ok: true, output: firstLine };
  } catch (err) {
    if (err?.code === "ENOENT" || /Microsoft Store/i.test(err?.message ?? "")) {
      return { ok: false, output: "not installed" };
    }
    const firstErr = String(err?.message ?? "unavailable").trim().split(/\r?\n/)[0];
    return { ok: false, output: firstErr };
  }
}

/**
 * Checks local Web3 & DevOps toolchain binaries.
 * @returns {Promise<CheckResult[]>}
 */
export async function checkToolchain() {
  const specs = [
    { name: "node", cmd: "node", args: ["-v"], required: true },
    { name: "git", cmd: "git", args: ["--version"], required: true },
    { name: "forge (Foundry)", cmd: "forge", args: ["--version"], required: false },
    { name: "cast (Foundry)", cmd: "cast", args: ["--version"], required: false },
    { name: "anvil (Foundry)", cmd: "anvil", args: ["--version"], required: false },
    { name: "gh (GitHub CLI)", cmd: "gh", args: ["--version"], required: false },
    { name: "python", cmd: process.platform === "win32" ? "python" : "python3", args: ["--version"], required: false },
    { name: "docker", cmd: "docker", args: ["--version"], required: false },
    { name: "slither", cmd: "slither", args: ["--version"], required: false },
  ];

  const results = [];
  for (const spec of specs) {
    const probe = await probeBinary(spec.cmd, spec.args);
    results.push({
      name: spec.name,
      status: probe.ok ? "pass" : spec.required ? "fail" : "warn",
      required: spec.required,
      detail: probe.output || (probe.ok ? "available" : "not found"),
    });
  }
  return results;
}
