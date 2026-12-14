import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { checkRpcEndpoint } from "../src/checks/rpc.mjs";
import { checkSecretHygiene } from "../src/checks/secrets.mjs";
import { parseArgs, runCli } from "../src/cli.mjs";

describe("web3-env-doctor", () => {
  it("parses CLI flags cleanly", () => {
    const parsed = parseArgs(["--rpc", "http://127.0.0.1:8545", "--check-dir", ".", "--json"]);
    assert.equal(parsed.rpcUrl, "http://127.0.0.1:8545");
    assert.equal(parsed.checkDir, ".");
    assert.equal(parsed.json, true);
    assert.equal(parsed.help, false);
  });

  it("verifies EVM JSON-RPC chainId and latest block against a live HTTP RPC server", async () => {
    const server = createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      const result = body.method === "eth_chainId" ? "0xaa36a7" : "0x100";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result }));
    });

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const res = await checkRpcEndpoint(`http://127.0.0.1:${port}`);
      assert.equal(res.status, "pass");
      assert.match(res.detail, /chainId=11155111/);
      assert.match(res.detail, /latestBlock=256/);
    } finally {
      server.close();
    }
  });

  it("detects unignored .env files and leaked private keys without exposing values", async () => {
    const dir = await mkdtemp(join(tmpdir(), "web3-doctor-"));
    try {
      await writeFile(join(dir, ".env.example"), "RPC_URL=http://127.0.0.1:8545\n", "utf8");
      const clean = await checkSecretHygiene(dir);
      assert.equal(clean.status, "pass");

      await writeFile(join(dir, ".env"), "SECRET=placeholder\n", "utf8");
      await writeFile(
        join(dir, "leak.txt"),
        `PRIVATE_KEY=0x${"ab".repeat(32)}\n`,
        "utf8",
      );

      const dirty = await checkSecretHygiene(dir);
      assert.equal(dirty.status, "fail");
      assert.equal(dirty.findings.length, 2);
      assert.ok(!dirty.detail.includes("ababab"), "Must never echo secret material");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("emits valid JSON output in --json mode", async () => {
    let output = "";
    const code = await runCli(["--json"], {
      log: (line) => {
        output += line;
      },
    });
    assert.equal(code, 0);
    const report = JSON.parse(output);
    assert.equal(report.ok, true);
    assert.ok(Array.isArray(report.checks));
    assert.ok(report.checks.some((c) => c.name === "node" && c.status === "pass"));
  });
});
