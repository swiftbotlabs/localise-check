// Production step: localise each brief with ByteDance Seed-X (Seed-X-PPO-7B), through the Gradio API of ByteDance's own
// Hugging Face Space "ByteDance-Seed/Seed-X" (/translate_text). No key needed; HF_TOKEN (optional) uses your own GPU quota.
// Resumable: briefs that already have an output are skipped. Writes data/seedx-outputs.json.
//   node produce/seedx.mjs
import fs from "node:fs";
const B = "https://bytedance-seed-seed-x.hf.space/gradio_api";
const OUT = new URL("../data/seedx-outputs.json", import.meta.url);
const { briefs } = JSON.parse(fs.readFileSync(new URL("../data/sources.json", import.meta.url), "utf8"));
const h = { "content-type": "application/json", ...(process.env.HF_TOKEN ? { authorization: `Bearer ${process.env.HF_TOKEN}` } : {}) };
const space = await (await fetch("https://huggingface.co/api/spaces/ByteDance-Seed/Seed-X")).json();
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { model: "ByteDance Seed-X-PPO-7B via the official Space ByteDance-Seed/Seed-X (Gradio API /translate_text)", space_sha: space.sha, records: [] };
export async function translate(text, target) {
  const { event_id } = await (await fetch(`${B}/call/translate_text`, { method: "POST", headers: h, body: JSON.stringify({ data: [text, "English", target] }) })).json();
  const body = await (await fetch(`${B}/call/translate_text/${event_id}`, { headers: h })).text();
  const data = body.split("\n").filter((l) => l.startsWith("data:")).at(-1);
  if (!body.includes("event: complete") || !data) return { event_id, output: null, status: "error (the Space returns this when its free GPU quota is used up; retry later)" };
  return { event_id, output: JSON.parse(data.slice(5))[0].trim(), status: "complete" };
}
for (const b of briefs) {
  if (out.records.find((r) => r.id === b.id && r.output)) continue;
  const t0 = Date.now(), at = new Date().toISOString().slice(0, 19) + "Z";
  const r = await translate(b.text, b.lang);
  out.records = out.records.filter((x) => x.id !== b.id).concat({ id: b.id, lang: b.lang, source: b.text, ...r, at, seconds: +((Date.now() - t0) / 1000).toFixed(1) });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(b.id, r.status, r.output);
}
