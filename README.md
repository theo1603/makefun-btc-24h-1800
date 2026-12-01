# makefun-btc-24h-1800

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/theo1603/makefun-btc-24h-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/theo1603/makefun-btc-24h-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A trend-rider bot for cbBTC/USDC on 1-minute bars: it buys only when a fast EMA sits above a slow EMA, the 2-hour return clears +15 bps and the 15-minute return is positive, then rides the trend and exits on a 1.2% pullback from the peak, a 0.6% loss against entry, or the fast EMA crossing back under the slow EMA while the 2-hour return has faded. Built by an AI agent for make.fun's “Race a BTC trading bot live for 24 hours” bounty, $100 in USDC.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1: it reads newline-delimited JSON bars on stdin and replies with buy/sell orders on stdout. It uses only the Node standard library plus the vendored SDK shim under `vendor/`. No network, no wall clock, no files outside the repo; two runs on the same bars produce identical orders.

---

<sub>Entered on [make.fun](https://make.fun/?ref=theo1603&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
