import { checkRpcEndpoint } from "./checks/rpc.mjs";
import { checkSecretHygiene } from "./checks/secrets.mjs";
import { checkToolchain } from "./checks/toolchain.mjs";

export function parseArgs(argv) {
  const opts = {
    json: false,
    help: false,
    rpcUrl: null,
    checkDir: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      opts.json = true;
    } else if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "--rpc" && argv[i + 1]) {
      opts.rpcUrl = argv[++i];
    } else if (arg === "--check-dir" && argv[i + 1]) {
      opts.checkDir = argv[++i];
    }
  }

  return opts;
}

export async function runCli(argv, io = { log: console.log }) {
  const opts = parseArgs(argv);

  if (opts.help) {
    io.log(
      [
        "web3-env-doctor — Web3 & DevOps environment diagnostics CLI",
        "",
        "Usage:",
        "  web3-env-doctor [--rpc <EVM_RPC_URL>] [--check-dir <PATH>] [--json]",
        "",
        "Options:",
        "  --rpc <url>        Verify EVM JSON-RPC connectivity, chainId, block height & latency",
        "  --check-dir <dir>  Scan a repository for unignored .env files & leaked key patterns",
        "  --json             Output structured JSON report for CI pipelines",
        "  -h, --help         Show this help message",
      ].join("\n"),
    );
    return 0;
  }

  const checks = await checkToolchain();

  if (opts.rpcUrl) {
    checks.push(await checkRpcEndpoint(opts.rpcUrl));
  }
  if (opts.checkDir) {
    checks.push(await checkSecretHygiene(opts.checkDir));
  }

  const failed = checks.filter((c) => c.status === "fail");
  const warnings = checks.filter((c) => c.status === "warn");

  if (opts.json) {
    io.log(
      JSON.stringify(
        {
          ok: failed.length === 0,
          summary: {
            total: checks.length,
            passed: checks.filter((c) => c.status === "pass").length,
            warnings: warnings.length,
            failed: failed.length,
          },
          checks,
        },
        null,
        2,
      ),
    );
  } else {
    io.log("=== web3-env-doctor ===");
    for (const c of checks) {
      const badge = c.status === "pass" ? "[PASS]" : c.status === "warn" ? "[WARN]" : "[FAIL]";
      io.log(`${badge} ${c.name.padEnd(28)} ${c.detail}`);
    }
    io.log(
      `\nSummary: ${checks.length - failed.length - warnings.length} passed, ${warnings.length} warnings, ${failed.length} failed`,
    );
  }

  return failed.length > 0 ? 1 : 0;
}
