import { Horizon } from '@stellar/stellar-sdk';
import { NETWORK_PASSPHRASE, DEFAULT_HORIZON, validateHorizonUrl } from '../config.js';

const notFound = (e) => e?.response?.status === 404 || e?.name === 'NotFoundError';

/**
 * NetworkAdapter: the only module that talks to Horizon. The endpoint is replaceable
 * (Testnet-compatible Horizon only); the network passphrase is fixed.
 */
export function createNetwork(horizonUrl = DEFAULT_HORIZON) {
  const url = validateHorizonUrl(horizonUrl);
  const server = new Horizon.Server(url);
  let verified = false;
  return {
    url, server,
    /** Refuse to sign when the endpoint is not Testnet (spec §6.1). */
    async verifyNetwork() {
      const root = await server.root();
      if (root.network_passphrase !== NETWORK_PASSPHRASE) throw new Error('wrong-network');
      verified = true; return root;
    },
    isVerified: () => verified,
    async getAccount(pk) {
      try { return await server.loadAccount(pk); } catch (e) { if (notFound(e)) return null; throw e; }
    },
    getFeeStats: () => server.feeStats(),
    /** Current base reserve in stroops (from the latest ledger). */
    async getReserve() {
      const r = await server.ledgers().order('desc').limit(1).call();
      return BigInt(r.records[0].base_reserve_in_stroops);
    },
    async getPool(id) {
      try { return await server.liquidityPools().liquidityPoolId(id).call(); }
      catch (e) { if (notFound(e)) return null; throw e; }
    },
    async getPathsReceive(sourceAssets, destAsset, destAmount) {
      return (await server.strictReceivePaths(sourceAssets, destAsset, destAmount).call()).records;
    },
    async getPathsSend(sourceAsset, sourceAmount, destAssets) {
      return (await server.strictSendPaths(sourceAsset, sourceAmount, destAssets).call()).records;
    },
    submit: (tx) => server.submitTransaction(tx),
    async getTransaction(hash) {
      try { return await server.transactions().transaction(hash).call(); }
      catch (e) { if (notFound(e)) return null; throw e; }
    },
    async listOperations(pk, limit = 50) {
      try { return (await server.operations().forAccount(pk).order('desc').limit(limit).call()).records; }
      catch (e) { if (notFound(e)) return []; throw e; }
    },
  };
}
