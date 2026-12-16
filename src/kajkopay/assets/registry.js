import { Asset, StrKey } from '@stellar/stellar-sdk';

/** Asset identity = code + FULL issuer. A ticker alone is never an identifier (spec §6.2). */
export class AssetRegistry {
  constructor(config) {
    this.config = config;
    this.assets = [];
    for (const a of config.assets) {
      if (a.type === 'native') this.assets.push({ symbol: 'XLM', asset: Asset.native() });
      else {
        const ok = StrKey.isValidEd25519PublicKey(a.issuer ?? '');
        this.assets.push({ symbol: a.code, asset: ok ? new Asset(a.code, a.issuer) : null, issuer: a.issuer, configured: ok });
      }
    }
  }
  /** True when public issuers are real (bootstrap has been run). */
  get ready() { return this.assets.every((a) => a.asset); }
  list() { return this.assets.filter((a) => a.asset); }
  get(symbol) { return this.assets.find((a) => a.symbol === symbol)?.asset ?? null; }
  symbolOf(asset) {
    const a = this.assets.find((x) => x.asset && x.asset.equals(asset));
    return a ? a.symbol : null;
  }
  symbolOfParts(type, code, issuer) {
    if (type === 'native') return 'XLM';
    const a = this.assets.find((x) => x.asset && !x.asset.isNative() && x.asset.getCode() === code && x.asset.getIssuer() === issuer);
    return a ? a.symbol : null;
  }
  /** Rejects look-alike tokens: only registered code+issuer pairs are supported. */
  isSupported(asset) { return this.symbolOf(asset) !== null; }
  fromHorizon(b) {
    return b.asset_type === 'native' ? Asset.native() : new Asset(b.asset_code, b.asset_issuer);
  }
  fromCanonical(s) {
    if (s === 'native') return Asset.native();
    const [code, issuer] = s.split(':');
    return new Asset(code, issuer);
  }
  /** Pairs of pools from config, resolved to full assets. */
  pools() {
    return (this.config.pools ?? []).map((p) => ({
      feeBps: p.feeBps ?? 30,
      assets: p.assets.map((s) => this.get(s)),
      symbols: p.assets,
    })).filter((p) => p.assets.every(Boolean));
  }
}
export const canonical = (asset) => (asset.isNative() ? 'native' : `${asset.getCode()}:${asset.getIssuer()}`);
