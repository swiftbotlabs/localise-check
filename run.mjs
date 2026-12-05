// The check step: for every case, buy an independent judgement through Telegraph (testnet, test USDC) with Gig Guard's deliver gate
// (src/, vendored): TASK_EXECUTION_QUALITY_GENERAL (fallback LLM_OUTPUT_EVALUATION_GENERAL), confirm mode on (a SUBMIT needs a second
// Miner to agree), at most $0.01 per answer; run cap LC_MAX_USD (default $1.00). Resumable: decided cases are skipped.
// Needs TELEGRAPH_PAYER_KEY (a funded testnet payer with escrow on Ethereum Sepolia).
//   GG_LEDGER=data/ledger.jsonl TELEGRAPH_NETWORK=eip155:11155111 node run.mjs
import fs from "node:fs";
import { deliverCheck, JUDGE_BUDGET } from "./src/guards.mjs";
import { readLedger } from "./src/ledger.mjs";
if (!/^0x[0-9a-fA-F]{64}$/.test(process.env.TELEGRAPH_PAYER_KEY || "")) { console.error("TELEGRAPH_PAYER_KEY is not set: refusing to run (a run without it would record HOLDs with no paid answer)"); process.exit(2); }
const { cases } = JSON.parse(fs.readFileSync(new URL("./data/cases.json", import.meta.url), "utf8"));
const cap = Number(process.env.LC_MAX_USD || 1);
const spent = () => readLedger().filter((x) => x.kind === "purchase").reduce((s, x) => s + Number(x.cost_usd || 0), 0);
const done = new Set(readLedger().filter((x) => x.kind === "decision" && x.gate === "deliver").map((x) => x.input?.name));
for (const c of cases) {
  if (done.has(c.id)) continue;
  if (spent() + 0.03 > cap + 1e-9) { console.log(`stop: run cap $${cap} reached`); break; }
  try {
    const d = await deliverCheck({ task: c.task, result: c.result, mustInclude: c.mustInclude, name: c.id });
    console.log(new Date().toISOString(), c.id, d.verdict, `$${d.cost_usd}`);
  } catch (e) {
    if (e.name === "EscrowFundsError") {
      const i = e.info || {};
      console.log(`stop: escrow balance exhausted at ${c.id} (short ${i.shortfall} uUSDC; deposit at least ${Math.max(i.shortfall || 0, 3 * JUDGE_BUDGET * cases.length)} uUSDC), rerun after the next ledger block`);
      process.exitCode = 3; break;
    }
    console.log(c.id, "ERROR", String(e.message || e).slice(0, 200));
    if (/daily cap|BudgetError/i.test(String(e))) break;
  }
}
console.log(JSON.stringify({ spent_usd: +spent().toFixed(4) }));
