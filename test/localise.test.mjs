// Offline tests: no wallet, no network. The case set, the decision rule and the scorer.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { deliverVerdict } from "../src/verdict.mjs";

const here = (f) => new URL(f, import.meta.url);
const rd = (f) => JSON.parse(fs.readFileSync(here(f), "utf8"));
const { cases } = rd("../data/cases.json");
const { briefs } = rd("../data/sources.json");
const outs = rd("../data/seedx-outputs.json");
const labels = rd("../data/labels.json").labels;

test("every case comes from a brief, a real Seed-X output and a label", () => {
  const ids = new Set(cases.map((c) => c.id));
  assert.equal(ids.size, cases.length, "case ids are unique");
  const byId = new Map(outs.records.filter((r) => r.output).map((r) => [r.id, r.output]));
  for (const c of cases) {
    const [bid, kind] = c.id.split("/");
    assert.ok(briefs.find((b) => b.id === bid), `${bid} has a brief`);
    assert.ok(labels[bid], `${bid} is labelled`);
    assert.ok(byId.has(bid), `${bid} has a Seed-X output`);
    if (kind === "seedx") assert.equal(c.result, byId.get(bid), `${c.id} is Seed-X's output unchanged`);
  }
});

test("a planted case differs from its Seed-X output by exactly the planted edit and is labelled not_done", () => {
  const planted = cases.filter((c) => c.source === "planted");
  assert.ok(planted.length > 0);
  for (const p of planted) {
    const bid = p.id.split("/")[0], l = labels[bid];
    const orig = cases.find((c) => c.id === `${bid}/seedx`);
    assert.equal(orig.truth, "done", "only correct outputs get a planted twin");
    assert.equal(p.truth, "not_done");
    assert.notEqual(p.result, orig.result);
    assert.equal(p.result, orig.result.replace(l.plant.find, l.plant.replace));
  }
});

test("required items survive in every correct Seed-X output (the free check passes a correct asset)", () => {
  for (const c of cases.filter((x) => x.truth === "done")) for (const m of c.mustInclude) assert.ok(c.result.includes(m), `${c.id} keeps ${m}`);
});

test("the free check catches a changed price or date before anyone is paid", () => {
  const s01 = cases.find((c) => c.id === "s01-es-price/planted");
  const s05 = cases.find((c) => c.id === "s05-pt-date/planted");
  for (const c of [s01, s05].filter(Boolean)) assert.ok(c.mustInclude.some((m) => !c.result.includes(m)), `${c.id} misses a required item`);
});

test("task + result fit the judge's 2,000-character limit", () => {
  for (const c of cases) assert.ok(c.task.length + c.result.length <= 2000, c.id);
});

test("decision rule: pass -> SUBMIT, fails -> FIX, unclear or no answer -> HOLD, missing item -> FIX even on a pass", () => {
  const j = (verdict) => ({ ok: true, intent: "TASK_EXECUTION_QUALITY_GENERAL", result: { verdict, score: 8 } });
  assert.equal(deliverVerdict(j("satisfies"), null, []).verdict, "SUBMIT");
  assert.equal(deliverVerdict(j("fails"), null, []).verdict, "FIX");
  assert.equal(deliverVerdict(j("partially"), null, []).verdict, "HOLD");
  assert.equal(deliverVerdict({ ok: false }, null, []).verdict, "HOLD");
  const r = deliverVerdict(j("satisfies"), null, ["49"]);
  assert.equal(r.verdict, "FIX");
  assert.match(r.reasons.join(" "), /missing from the result: 49/);
});

test("scorer: side-by-side counts from a synthetic ledger", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lc-"));
  const led = path.join(dir, "ledger.jsonl");
  // the gate stops every defect and ships every correct asset; one judge answer per case at $0.002, 3 s each
  const lines = cases.flatMap((c) => {
    const good = c.truth === "done";
    return [
      { kind: "purchase", purpose: "deliver", cost_usd: 0.002, ms: 3000 },
      { kind: "decision", gate: "deliver", input: { name: c.id }, verdict: good ? "SUBMIT" : "FIX", evidence: [{ ok: true, intent: "TASK_EXECUTION_QUALITY_GENERAL", result: { verdict: good ? "satisfies" : "fails" } }] },
    ];
  });
  fs.writeFileSync(led, lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  const out = execFileSync(process.execPath, [here("../score.mjs").pathname], { env: { ...process.env, GG_LEDGER: led, LC_NO_WRITE: "1" }, encoding: "utf8" });
  const t = JSON.parse(out.trim().split("\n").at(-1));
  const good = cases.filter((c) => c.truth === "done").length, bad = cases.length - good;
  assert.equal(t.decided, cases.length);
  assert.equal(t.side_by_side.alone.shipped_bad, bad, "Seed-X alone ships every defect");
  assert.equal(t.side_by_side.gate.shipped_good, good);
  assert.equal(t.side_by_side.gate.shipped_bad, 0);
  assert.equal(t.bad_stopped_by_judge, bad);
  assert.equal(t.paid_answers, cases.length);
  assert.equal(t.median_answer_s, 3);
  assert.ok(t.side_by_side.free.shipped_bad < bad, "the free check alone already stops some defects");
  fs.rmSync(dir, { recursive: true, force: true });
});
