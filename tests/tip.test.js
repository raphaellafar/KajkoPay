import { expect, it, vi } from 'vitest';
import { advanceTip } from '../src/kajkopay/payments/tip.js';

it('requires separate user actions for sponsor, deployment and a single transfer', async () => {
  const state = { stage: 'start', to: 'merchant' };
  const tip = vi.fn(async () => 'receipt');
  const create = vi.fn(async () => ({ tip }));
  const provision = vi.fn(async () => create);
  const click = () => advanceTip(state, provision);
  await Promise.all([click(), click()]);
  expect(provision).toHaveBeenCalledTimes(1);
  expect(create).not.toHaveBeenCalled();
  await click();
  expect(tip).not.toHaveBeenCalled();
  await Promise.all([click(), click()]);
  await click();
  expect(tip).toHaveBeenCalledExactlyOnceWith('merchant');
  expect(state).toMatchObject({ stage: 'paid', hash: 'receipt', pending: false });
});

it('does not resubmit if confirmation is lost', async () => {
  const tip = vi.fn().mockRejectedValue(new Error('timeout'));
  const state = { stage: 'sign', wallet: { tip }, to: 'merchant' };
  await advanceTip(state);
  await advanceTip(state);
  expect(state.stage).toBe('unknown');
  expect(tip).toHaveBeenCalledTimes(1);
});

it('stops after cancelled registration', async () => {
  const state = { stage: 'create', create: vi.fn().mockRejectedValue(new Error('cancel')) };
  await advanceTip(state);
  expect(state).toMatchObject({ stage: 'failed', pending: false });
});
