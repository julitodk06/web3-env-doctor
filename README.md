# web3-env-doctor

Zero-dependency **DevOps & Web3 environment diagnostics CLI** (Node.js 20+ ESM) for verifying local developer toolchains, EVM JSON-RPC health, and pre-commit secret hygiene before smart contract or full-stack deployments.

## Capabilities

- **Toolchain Audit:** Verifies `node`, `git`, Foundry (`forge`, `cast`, `anvil`), `gh`, `python`, `docker`, and `slither`.
- **EVM JSON-RPC Health (`--rpc`):** Queries `eth_chainId` and `eth_blockNumber` in parallel and reports round-trip latency.
- **Secret Hygiene Gate (`--check-dir`):** Flags unignored `.env` files and leaked private key / token / mnemonic patterns without echoing secret material.
- **CI-Ready JSON Output (`--json`):** Emits structured JSON and exits non-zero on required check failures.

## Quick Start

```bash
# Run local toolchain diagnostics
node ./bin/web3-env-doctor.mjs

# Include live EVM RPC check + workspace secret hygiene scan
node ./bin/web3-env-doctor.mjs \
  --rpc https://ethereum-sepolia-rpc.publicnode.com \
  --check-dir .

# Machine-readable JSON output for CI pipelines
node ./bin/web3-env-doctor.mjs --check-dir . --json

# Run unit tests (built-in node:test, zero external dependencies)
npm test
```

## License

MIT
