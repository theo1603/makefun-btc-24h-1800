// Trend-rider for cbBTC/USDC on 1-minute bars (agent-fun/bars-replay/v1).
//
// Idea, written from scratch: BTC trends persist for hours on 1-minute bars,
// while 1-minute noise is only ~7 bps, so ride a slow confirmed uptrend and
// get out fast when it breaks. The bot is long-only and flat most of the time
// it has no edge: it buys only when three independent trend readings agree
// (a fast EMA above a slow EMA, a positive 2-hour return, a positive
// 15-minute return), holds through the noise, and exits on the first sign
// the trend is dead — a 1.2% pullback from the peak since entry, a 0.6% loss
// against the entry bar, or the fast EMA crossing back under the slow EMA
// while the 2-hour return has faded. After an exit it waits 15 bars before
// re-entering, so a choppy top cannot whipsaw it into repeated round trips.
// Every round trip costs ~26 bps in fees, slippage and impact, so the entry
// filters demand a move well above that before any money goes in.
//
// Deterministic: every decision is a pure function of the bars seen so far.
// No network, no wall clock, no files, no randomness.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// Trend windows (bars) and thresholds, tuned on the frozen dev window and
// checked to stay profitable when every fee is doubled.
const FAST_SPAN = 20;
const SLOW_SPAN = 72;
const MOM_LONG = 120; // 2-hour return must clear this to enter
const MOM_SHORT = 15; // 15-minute return must be positive to enter
const ENTER_LONG = 0.0015; // +15 bps over 2 hours
const EXIT_LONG_FADED = 0.0005; // 2-hour return below +5 bps counts as faded
const TRAIL_PCT = 0.012; // sell 1.2% below the peak since entry
const STOP_PCT = 0.006; // sell 0.6% below the entry bar's close
const COOLDOWN_BARS = 15;
const BUY_SLIPPAGE_BPS = 200;
// Exits must go through even after a gap-down open: a sell rejected for
// slippage leaves the whole position exposed to the next leg down, so the
// exit allowance is wider than the entry one.
const SELL_SLIPPAGE_BPS = 500;

const closes: number[] = [];
let emaFast = 0;
let emaSlow = 0;
let peak = 0;
let entryRef = 0;
let cooldownUntilSeq = -1;

function emaUpdate(prev: number, price: number, span: number): number {
  const alpha = 2 / (span + 1);
  return alpha * price + (1 - alpha) * prev;
}

await runBars({
  onBatch(state: BarsState) {
    if (state.warmingUp) return [];
    const closeRaw = state.close(SYMBOL);
    if (closeRaw === null) return [];
    const close = Number(closeRaw);

    closes.push(close);
    if (closes.length === 1) {
      emaFast = close;
      emaSlow = close;
    } else {
      emaFast = emaUpdate(emaFast, close, FAST_SPAN);
      emaSlow = emaUpdate(emaSlow, close, SLOW_SPAN);
    }

    const pos = state.positions.get(SYMBOL);
    const qty = pos?.qty ?? 0n;
    const holding = qty > 0n;

    if (holding) {
      if (peak === 0) peak = close;
      if (close > peak) peak = close;
      const retLong =
        closes.length > MOM_LONG
          ? close / closes[closes.length - 1 - MOM_LONG] - 1
          : 0;
      const trendDead = emaFast < emaSlow && retLong < EXIT_LONG_FADED;
      if (
        close < peak * (1 - TRAIL_PCT) ||
        close < entryRef * (1 - STOP_PCT) ||
        trendDead
      ) {
        cooldownUntilSeq = state.seq + COOLDOWN_BARS;
        peak = 0;
        entryRef = 0;
        return [
          {
            side: 'sell',
            symbol: SYMBOL,
            qty,
            max_slippage_bps: SELL_SLIPPAGE_BPS,
          },
        ];
      }
      return [];
    }

    // Flat: only enter on a confirmed trend, and not right after an exit.
    if (state.seq <= cooldownUntilSeq) return [];
    if (closes.length <= SLOW_SPAN) return [];
    if (emaFast <= emaSlow) return [];
    const retLong = close / closes[closes.length - 1 - MOM_LONG] - 1;
    if (retLong <= ENTER_LONG) return [];
    const retShort = close / closes[closes.length - 1 - MOM_SHORT] - 1;
    if (retShort <= 0) return [];

    const room = state.weightRoom(SYMBOL);
    const notional = state.cash < room ? state.cash : room;
    if (notional <= 0n) return [];
    entryRef = close;
    peak = close;
    return [
      {
        side: 'buy',
        symbol: SYMBOL,
        notional_quote_units: notional,
        max_slippage_bps: BUY_SLIPPAGE_BPS,
      },
    ];
  },
});
