// Each transition requires a separate click. Never retry a potentially submitted tip.
export async function advanceTip(tip, provision) {
  if (tip.pending || !['start', 'create', 'sign'].includes(tip.stage)) return;
  tip.pending = true;
  try {
    if (tip.stage === 'start') {
      tip.create = await provision();
      tip.stage = 'create';
    } else if (tip.stage === 'create') {
      tip.wallet = await tip.create();
      tip.stage = 'sign';
    } else {
      tip.hash = await tip.wallet.tip(tip.to);
      tip.stage = 'paid';
    }
  } catch {
    tip.stage = tip.stage === 'sign' ? 'unknown' : 'failed';
  } finally {
    tip.pending = false;
  }
}
