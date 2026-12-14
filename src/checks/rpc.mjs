/**
 * Checks EVM JSON-RPC connectivity, chainId, latest block number, and response latency.
 * @param {string} rpcUrl
 * @param {number} [timeoutMs=8000]
 */
export async function checkRpcEndpoint(rpcUrl, timeoutMs = 8000) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const rpcCall = async (method, id) => {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id, method, params: [] }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      if (json.error) {
        throw new Error(json.error.message ?? "RPC error");
      }
      return json.result;
    };

    const [chainIdHex, blockNumberHex] = await Promise.all([
      rpcCall("eth_chainId", 1),
      rpcCall("eth_blockNumber", 2),
    ]);

    const chainId = Number.parseInt(String(chainIdHex), 16);
    const blockNumber = Number.parseInt(String(blockNumberHex), 16);
    const latencyMs = Date.now() - start;

    return {
      name: `rpc (${rpcUrl})`,
      status: "pass",
      required: true,
      detail: `chainId=${chainId} latestBlock=${blockNumber} latency=${latencyMs}ms`,
    };
  } catch (err) {
    return {
      name: `rpc (${rpcUrl})`,
      status: "fail",
      required: true,
      detail: `unreachable: ${err?.message ?? String(err)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}
