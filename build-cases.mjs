// Builds data/cases.json from the briefs, the Seed-X outputs and data/labels.json (written and frozen BEFORE any paid run).
// Two cases per brief:
//   <id>/seedx    Seed-X's own output, labelled by us against the brief (truth "done" or "not_done", with the reason).
//   <id>/planted  only where Seed-X's output is labelled done: the same output with ONE planted commercial defect (truth "not_done").
// mustInclude = strings that must survive verbatim in any language (prices, codes, product names): the free check before paying.
import fs from "node:fs";
import crypto from "node:crypto";
const rd = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
const { briefs } = rd("./data/sources.json");
const outs = new Map(rd("./data/seedx-outputs.json").records.filter((r) => r.output).map((r) => [r.id, r]));
const labels = rd("./data/labels.json").labels;
export const task = (b) => `Localise this text for ${b.market} (${b.lang}). ${b.brief} Text: '${b.text}'`;
const cases = [];
for (const b of briefs) {
  const o = outs.get(b.id), l = labels[b.id];
  if (!o || !l) continue;
  cases.push({ id: `${b.id}/seedx`, task: task(b), result: o.output, mustInclude: l.mustInclude || [], truth: l.truth, ...(l.truth === "not_done" ? { defect: `Seed-X: ${l.why}` } : {}), source: "seedx" });
  if (l.truth === "done" && l.plant) {
    if (!o.output.includes(l.plant.find)) throw new Error(`${b.id}: plant text not found in the Seed-X output: ${l.plant.find}`);
    cases.push({ id: `${b.id}/planted`, task: task(b), result: o.output.replace(l.plant.find, l.plant.replace), mustInclude: l.mustInclude || [], truth: "not_done", defect: `planted: ${l.plant.defect}`, source: "planted" });
  }
}
const body = { note: "Use case #36 run: Seed-X (ByteDance) localisations, labelled against each brief by Swift Bot Labs before any paid check, plus one planted commercial defect per correct output. Built by build-cases.mjs.", cases };
fs.writeFileSync(new URL("./data/cases.json", import.meta.url), JSON.stringify(body, null, 1));
const sha = crypto.createHash("sha256").update(JSON.stringify(body)).digest("hex");
console.log(JSON.stringify({ cases: cases.length, seedx: cases.filter((c) => c.source === "seedx").length, planted: cases.filter((c) => c.source === "planted").length, seedx_not_done: cases.filter((c) => c.source === "seedx" && c.truth === "not_done").length, sha256: sha }));
