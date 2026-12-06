// Scores the run against data/cases.json truth and writes RESULTS.md + data/results.json. Reads GG_LEDGER (default data/ledger.jsonl;
// several ledgers comma-separated: a later one replaces a decision only when the earlier one had no paid answer at all) and, if
// present, data/receipts-verify.json (from `GG_LEDGER=data/ledger.jsonl node src/cli.mjs verify data/receipts-verify.json`).
// Side by side for the same cases: Seed-X alone (ships everything), Seed-X + the free required-items check, Seed-X + the paid check.
import fs from "node:fs";
const here = (f) => new URL(f, import.meta.url);
// LC_RUN=2 scores a second run: reads/writes data/receipts-verify.run2.json, RESULTS.run2.md, data/results.run2.json.
const RUN = process.env.LC_RUN ? `.run${process.env.LC_RUN}` : "";
const ledgers = (process.env.GG_LEDGER || (fs.existsSync(here("./data/ledger.jsonl")) ? here("./data/ledger.jsonl") : here("./data/ledger.public.jsonl")).pathname).split(",").filter(Boolean);
const { cases } = JSON.parse(fs.readFileSync(here("./data/cases.json"), "utf8"));
const out = JSON.parse(fs.readFileSync(here("./data/seedx-outputs.json"), "utf8"));
const runs = ledgers.map((f) => fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)));
const lines = runs.flat();
export const judgeSays = (d) => {
  const e = (d.evidence || [])[0]; if (!e?.ok) return "none";
  const v = e.intent === "TASK_EXECUTION_QUALITY_GENERAL" ? e.result?.verdict : e.result?.rating;
  return ["satisfies", "Excellent", "Good"].includes(v) ? "pass" : ["fails", "Poor", "Fails"].includes(v) ? "fail" : "unclear";
};
const dec = new Map(); const retried = [];
for (const [i, run] of runs.entries()) for (const x of run.filter((y) => y.kind === "decision" && y.gate === "deliver")) {
  const id = x.input?.name, prev = dec.get(id);
  if (!prev) dec.set(id, x); else if (i > 0 && judgeSays(prev) === "none") { dec.set(id, x); retried.push(id); }
}
const free = (c) => (c.mustInclude || []).every((m) => c.result.includes(m)); // the free check passes
const row = { alone: { shipped_good: 0, shipped_bad: 0 }, free: { shipped_good: 0, shipped_bad: 0 }, gate: { shipped_good: 0, shipped_bad: 0, held: 0, sent_back: 0 } };
const t = { cases: cases.length, decided: 0, good: 0, bad: 0, seedx_bad: 0, planted: 0, bad_stopped_by_judge: 0 };
const rows = [];
for (const c of cases) {
  const good = c.truth === "done"; good ? t.good++ : t.bad++;
  if (!good && c.source === "seedx") t.seedx_bad++; if (c.source === "planted") t.planted++;
  row.alone[good ? "shipped_good" : "shipped_bad"]++;
  if (free(c)) row.free[good ? "shipped_good" : "shipped_bad"]++;
  const d = dec.get(c.id); if (!d) { rows.push(`| ${c.id} | ${c.truth} | not run | | ${c.defect || ""} |`); continue; }
  t.decided++;
  const j = judgeSays(d);
  if (d.verdict === "SUBMIT") row.gate[good ? "shipped_good" : "shipped_bad"]++;
  else if (d.verdict === "HOLD") row.gate.held++; else row.gate.sent_back++;
  if (!good && j === "fail") t.bad_stopped_by_judge++;
  rows.push(`| ${c.id} | ${c.truth} | ${free(c) ? "pass" : "missing item"} | ${j} | ${d.verdict} | ${c.defect || ""} |`);
}
const buys = lines.filter((x) => x.kind === "purchase" && String(x.purpose || "").startsWith("deliver"));
t.paid_answers = buys.length; t.cost_usd = +buys.reduce((s, x) => s + Number(x.cost_usd || 0), 0).toFixed(4);
const lat = buys.map((x) => Number(x.latency_ms || x.ms || 0)).filter(Boolean).sort((a, b) => a - b);
t.median_answer_s = lat.length ? +(lat[Math.floor(lat.length / 2)] / 1000).toFixed(1) : null;
t.cost_per_usable_usd = row.gate.shipped_good ? +(t.cost_usd / row.gate.shipped_good).toFixed(4) : null;
t.retried = retried; t.side_by_side = row;
let rv = null; try { rv = JSON.parse(fs.readFileSync(here(`./data/receipts-verify${RUN}.json`), "utf8")); delete rv.receipts; } catch {}
const s = (n) => `${n}`;
const md = [
  `# Use case #36: ByteDance Seed-X localisations, checked through Telegraph before they ship${RUN ? ` (run ${process.env.LC_RUN})` : ""}`, "",
  process.env.LC_NOTE ? `> ${process.env.LC_NOTE}` : null, process.env.LC_NOTE ? "" : null,
  `> Production: ${out.model}, Space commit ${String(out.space_sha).slice(0, 7)}. Briefs and labels written by Swift Bot Labs before any paid check`,
  "> (labels: data/labels.json; planted defects: one per correct output, truth by construction). Check: an independent judgement bought",
  "> through Telegraph on testnet (test USDC), confirm mode on. Small set; each case ran once.", "",
  `- Cases: ${t.cases} (${t.good} correct, ${t.bad} defective: ${t.seedx_bad} Seed-X's own, ${t.planted} planted). Decided: ${t.decided}.`, "",
  "| same cases | correct shipped | defects shipped | not shipped |", "|---|---|---|---|",
  `| Seed-X alone | ${row.alone.shipped_good} of ${t.good} | ${row.alone.shipped_bad} of ${t.bad} | 0 |`,
  `| Seed-X + free required-items check | ${row.free.shipped_good} of ${t.good} | ${row.free.shipped_bad} of ${t.bad} | ${t.cases - row.free.shipped_good - row.free.shipped_bad} |`,
  `| Seed-X + paid Telegraph check (the gate) | ${row.gate.shipped_good} of ${t.good} | ${row.gate.shipped_bad} of ${t.bad} | ${row.gate.sent_back} sent back, ${row.gate.held} held for a human |`, "",
  `- The paid judge itself said "fails" on ${t.bad_stopped_by_judge} of the ${t.bad} defective outputs.`,
  `- Cost: $${t.cost_usd} test USDC for ${t.paid_answers} paid answers; per usable (accepted, correct) asset: ${t.cost_per_usable_usd === null ? "n/a" : "$" + t.cost_per_usable_usd}.${t.median_answer_s ? ` Median paid answer: ${t.median_answer_s} s.` : ""}`,
  retried.length ? `- Retried after a timeout with no paid answer (answered cases never re-run): ${retried.join(", ")}.` : "",
  rv ? `- Receipts re-checked on the Telegraph node: ${JSON.stringify(rv)}.` : "- Receipts: `GG_LEDGER=data/ledger.jsonl node src/cli.mjs verify data/receipts-verify.json`.", "",
  "| case | truth | free check | judge alone | gate | defect |", "|---|---|---|---|---|---|", ...rows, "",
  "Reproduce the scoring (no wallet): `node score.mjs`. Re-run the paid check: see README.", "",
];
if (!process.env.LC_NO_WRITE) {
  fs.writeFileSync(here(`./RESULTS${RUN}.md`), md.filter((l) => l !== null).join("\n"));
  fs.writeFileSync(here(`./data/results${RUN}.json`), JSON.stringify(t, null, 1));
}
console.log(JSON.stringify(t));
