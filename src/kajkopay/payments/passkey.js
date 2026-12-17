import { Asset, Keypair, rpc, TransactionBuilder, Contract, Address, nativeToScVal } from '@stellar/stellar-sdk';
import { SmartAccountKit, MemoryStorage } from 'smart-account-kit';
import { NETWORK_PASSPHRASE, FRIENDBOT } from '../config.js';

const rpcUrl = 'https://soroban-testnet.stellar.org';
const native = Asset.native().contractId(NETWORK_PASSPHRASE);

// Disposable Testnet fee payer. Never pass the classic wallet or its credentials to the kit.
export async function provision() {
  const payer = Keypair.random();
  const server = new rpc.Server(rpcUrl);
  const kit = new SmartAccountKit({
    rpcUrl, networkPassphrase: NETWORK_PASSPHRASE, storage: new MemoryStorage(),
    accountWasmHash: 'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1',
    webauthnVerifierAddress: 'CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F',
    deployerSecret: payer.secret(), rpId: location.hostname,
  });
  const response = await fetch(FRIENDBOT + '?addr=' + payer.publicKey());
  if (!response.ok) throw new Error('friendbot');
  for (let i = 0; i < 10; i++) {
    try { await server.getAccount(payer.publicKey()); break; }
    catch (error) {
      if (i === 9) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  return async () => {
    const { contractId, submitResult } = await kit.createWallet('KajkoPay Testnet', 'Coffee tip ' + payer.publicKey().slice(-6), { autoSubmit: true });
    if (!submitResult?.success) throw new Error("deployment");
    const account = await server.getAccount(payer.publicKey());
    const tx = new TransactionBuilder(account, { fee: '100', networkPassphrase: NETWORK_PASSPHRASE })
      .addOperation(new Contract(native).call('transfer', new Address(payer.publicKey()).toScVal(),
        new Address(contractId).toScVal(), nativeToScVal(10_000_000n, { type: 'i128' })))
      .setTimeout(60).build();
    const funded = await server.prepareTransaction(tx);
    funded.sign(payer);
    const sent = await server.sendTransaction(funded);
    if (sent.status !== 'PENDING' || (await server.pollTransaction(sent.hash)).status !== 'SUCCESS')
      throw new Error('funding');
    return { contractId, async tip(to) {
      const result = await kit.transfer(native, to, 1);
      if (!result.success) throw result.error;
      return result.hash;
    } };
  };
}
