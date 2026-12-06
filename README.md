# Localise Check

Localised ad copy from ByteDance Seed-X, accepted only after an independent check bought through Telegraph.
For advertisers, agencies and marketplaces that push the same promotion into many markets: a wrong price, date, legal line or
"do not" in one language is a refund, a complaint or a regulator letter. Each asset gets SUBMIT, FIX or HOLD, with a receipt.

```
brief + source text ──► Seed-X (ByteDance, translation) ──► localised asset
                                                     │
            free check: prices, codes, names kept ◄──┤
  paid check: Telegraph Miner judges brief vs asset ◄┘   (a second Miner must agree before SUBMIT)
                                                     ▼
                         SUBMIT (ship) · FIX (back to production, with the reason) · HOLD (a human looks)
```

**Network: Telegraph testnet (test USDC).** The production model is real: ByteDance's Seed-X-PPO-7B, called through ByteDance's own
Hugging Face Space (`ByteDance-Seed/Seed-X`, Gradio API `/translate_text`). Results: [RESULTS.md](RESULTS.md) (run 1) and [RESULTS.run2.md](RESULTS.run2.md) (run 2).

## Results (testnet, 5-6 Dec 2026): two runs on the same 13 cases

13 cases: 7 Seed-X outputs (6 correct, 1 that broke its brief: 14 inches left unconverted for Mexico) and 6 copies of correct outputs
with one planted commercial defect each (price, dropped legal line, added claim, dropped "do not", date, inflated claim).

| same cases | correct shipped | defects shipped | not shipped |
|---|---|---|---|
| Seed-X alone | 6 of 6 | 7 of 7 | 0 |
| Seed-X + free required-items check | 6 of 6 | 5 of 7 | 2 |
| Seed-X + paid check, run 1 (default settings) | 2 of 6 | 0 of 7 | 7 sent back, 4 held for a person |
| Seed-X + paid check, run 2 (no-verdict answers go to the panel) | 6 of 6 | 0 of 7 | 6 sent back, 1 held for a person |

Run 1 (5 Dec, [RESULTS.md](RESULTS.md)): 15 paid answers, $0.15 test USDC, 15 of 15 receipts settled on the node. The first Miner (6255) gave a score of 10 of 10 but no verdict on
3 correct assets, and the gate fails closed on a missing verdict, so they were held; 1 more was sent back because the judge read "keep the
guarantee exactly" as "do not translate it".

Run 2 (6 Dec, [RESULTS.run2.md](RESULTS.run2.md)): two opt-in settings of the check engine, measured on outside data before
(a first answer without a clear verdict goes to a panel of other Miners; a score-only panel answer votes, 8+ pass, 4- fail).
29 paid answers, $0.29 test USDC, 29 of 29 receipts settled on the node. A different first Miner (4425) answered this time and passed all 6 correct assets, each confirmed by a
second Miner; on 4 defects it answered "partially satisfies", and the panel sent them back. Seed-X's unconverted inches were held for a
person. Part of the improvement is the settings, part is which Miner answered first: both runs are published, with every receipt.

Seed-X is a translation model: it gets the text and the target language, and the brief goes to the check.

## Try it

Score the published run (Node 20+, no wallet, no keys, no install):

```
node score.mjs        # rewrites RESULTS.md from data/cases.json + data/ledger.public.jsonl (run 1)
LC_RUN=2 GG_LEDGER=data/ledger.run2.public.jsonl node score.mjs   # run 2 -> RESULTS.run2.md
npm test              # offline tests
```

Produce your own localisations with Seed-X (free; the Space has a small GPU quota, so a run may need retries later):

```
node produce/seedx.mjs          # data/sources.json -> data/seedx-outputs.json
```

Label them (data/labels.json: done / not_done against the brief, plus one planted defect per correct output), build the cases and
buy the checks (needs a funded Telegraph testnet payer):

```
node build-cases.mjs
npm install
TELEGRAPH_PAYER_KEY=0x... TELEGRAPH_NETWORK=eip155:11155111 GG_LEDGER=data/ledger.jsonl node run.mjs   # run cap LC_MAX_USD, default $1
# run 2 settings: add GG_UNCLEAR_TO_PANEL=1 GG_SCORE_VOTES=1
GG_LEDGER=data/ledger.jsonl node src/cli.mjs verify data/receipts-verify.json                          # re-check every receipt on the node
```

Re-check the published receipts yourself (read-only, no key): `GG_LEDGER=data/ledger.public.jsonl node src/cli.mjs verify /tmp/rv.json`. Run 2: `GG_LEDGER=data/ledger.run2.public.jsonl node src/cli.mjs verify /tmp/rv2.json`.

```
node score.mjs
```

## What is bought

One `TASK_EXECUTION_QUALITY_GENERAL` answer per asset (fallback `LLM_OUTPUT_EVALUATION_GENERAL`), at most $0.01 each, with the brief and
the localised text. Confirm mode: a "pass" needs a second Miner to agree (2 of 2, or 2 of 3); a split or no answer is HOLD. Every answer
returns a Telegraph receipt (`receipt_hash`, epoch, Miner, amount) that anyone can re-check on the node.

## Limits

- Small set, written by us; each case ran once. Planted defects are truth by construction; Seed-X's own outputs were labelled by us
  against the brief before any paid check.
- Testnet payments. The Miners judge text only: up to 2,000 characters per check.
- Seed-X runs through a public demo Space with a small free GPU quota; a production service would host the model (or use ByteDance's
  ModelArk API).
- The check engine in `src/` is Gig Guard's deliver gate (our separate entry, MIT), copied here so this repo runs on its own.

Swift Bot Labs · github.com/swiftbotlabs · MIT
