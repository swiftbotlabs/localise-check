# Use case #36: ByteDance Seed-X localisations, checked through Telegraph before they ship (run 2)

> Production: ByteDance Seed-X-PPO-7B via the official Space ByteDance-Seed/Seed-X (Gradio API /translate_text), Space commit 4d0bc11. Briefs and labels written by Swift Bot Labs before any paid check
> (labels: data/labels.json; planted defects: one per correct output, truth by construction). Check: an independent judgement bought
> through Telegraph on testnet (test USDC), confirm mode on. Small set; each case ran once.

- Cases: 13 (6 correct, 7 defective: 1 Seed-X's own, 6 planted). Decided: 13.

| same cases | correct shipped | defects shipped | not shipped |
|---|---|---|---|
| Seed-X alone | 6 of 6 | 7 of 7 | 0 |
| Seed-X + free required-items check | 6 of 6 | 5 of 7 | 2 |
| Seed-X + paid Telegraph check (the gate) | 6 of 6 | 0 of 7 | 6 sent back, 1 held for a human |

- The paid judge itself said "fails" on 1 of the 7 defective outputs.
- Cost: $0.29 test USDC for 29 paid answers; per usable (accepted, correct) asset: $0.0483. Median paid answer: 7.3 s.

- Receipts re-checked on the Telegraph node: {"total":29,"settled":29,"pending":0,"mismatch":0,"other":0}.

| case | truth | free check | judge alone | gate | defect |
|---|---|---|---|---|---|
| s01-es-price/seedx | done | pass | pass | SUBMIT |  |
| s01-es-price/planted | not_done | missing item | unclear | FIX | planted: price changed 49 -> 39 euros |
| s02-fr-legal/seedx | done | pass | pass | SUBMIT |  |
| s02-fr-legal/planted | not_done | pass | unclear | FIX | planted: legal line dropped (offer for new members only) |
| s03-de-claim/seedx | done | pass | pass | SUBMIT |  |
| s03-de-claim/planted | not_done | pass | unclear | FIX | planted: added an unsupported claim ('100% organic') |
| s04-it-negation/seedx | done | pass | pass | SUBMIT |  |
| s04-it-negation/planted | not_done | pass | fail | FIX | planted: negation dropped: tells users to use the heater in a bathroom |
| s05-pt-date/seedx | done | pass | pass | SUBMIT |  |
| s05-pt-date/planted | not_done | missing item | unclear | FIX | planted: date changed 14 -> 4 December |
| s06-es-units/seedx | not_done | pass | unclear | HOLD | Seed-X: the brief asks to convert inches to centimetres (35.6 cm); Seed-X kept '14 pulgadas' with no centimetres |
| s07-fr-product/seedx | done | pass | pass | SUBMIT |  |
| s07-fr-product/planted | not_done | pass | unclear | FIX | planted: claim inflated: removes 99% -> 100% of chlorine |

Reproduce the scoring (no wallet): `node score.mjs`. Re-run the paid check: see README.
