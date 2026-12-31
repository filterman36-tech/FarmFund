# Authorization fee (2.5%) — implementation guide

## Behaviour

- The fee is **2.5% of the grant amount, added on top**. The grower pays
  `amount + fee`; the grant itself is not reduced.
- The fee is charged at **withdrawal time**, on approved applications only.
  Grant funds stay held until the fee is recorded.
- The breakdown, the total, and the disclosure line are all rendered in the
  confirm view **before** the confirm button, and the button stays disabled
  until the grower ticks an acknowledgement box.
- The fee is stored **separately** from the grant amount, on both the
  application and an immutable `withdrawals` ledger document.
- The rate lives in exactly one place: `AUTHORIZATION_FEE_RATE` in
  `src/lib/fees.ts`. The Firestore rules mirror it as 250 basis points and
  recompute the fee server-side, so a client cannot under-report it.

## Files

| File | Status |
|---|---|
| `src/lib/fees.ts` | new — rate, disclosure, integer-cent math |
| `src/components/WithdrawalModal.tsx` | new — breakdown, disclosure, gated confirm, receipt |
| `src/types.ts` | patched — six fee fields on `GrantApplication` |
| `src/App.tsx` | patched — fee + release handlers, modal wiring |
| `src/components/ApplicationWizard.tsx` | patched — upfront disclosure in step 4 |
| `src/components/ClientPortal.tsx` | merge — see `MANUAL-MERGE/ClientPortal.tsx.md` |
| `firestore.rules` | merge — see `MANUAL-MERGE/firestore.rules.md` |
| `firestore.rules.test.ts` | merge — see `MANUAL-MERGE/firestore.rules.test.ts.md` |

Unchanged: `src/lib/validation.ts`, `src/data/grants.ts`, `src/lib/firebase.ts`,
`firebase-blueprint.json`, and all other components.

## Order of work

1. Branch: `git checkout -b feat/authorization-fee`
2. Drop in the three new/patched files.
3. Apply the ClientPortal and rules merges.
4. `npm run lint` — must be clean.
5. `firebase emulators:start` then run the rules tests. All six new cases must pass.
6. Deploy rules **before** the frontend, or fee writes will be rejected.

## State machine

```
approved + feeStatus:unpaid  --(action 5, grower pays fee)-->  approved + feeStatus:paid
approved + feeStatus:paid + fundsReleased:false  --(action 6)-->  fundsReleased:true
```

Action 5 writes the ledger doc first, then stamps the application. If the second
write fails the ledger still holds the record; the application is retried from the
portal, where `feeStatus` is still `unpaid`.

## Compliance notes

- **Disclosed before commit.** The breakdown, fee, total and disclosure string are
  in the same view as the button. The button is disabled until acknowledged.
- **Disclosed before the first commitment too.** The wizard's step 4 carries the
  same disclosure so the fee is known before an application is even filed.
- **Auditable.** Every payment leaves an immutable document with the rate, the
  basis-point snapshot, the computed fee, the total, the disclosure text as
  rendered at the time, and a receipt code.
- **Rate changes are historical.** `authorizationFeeRate` is snapshotted per
  transaction, so a later rate change never rewrites past records.
- **Rounding is deterministic.** Integer cents, `ceil` on the fee. Client and
  rules round identically.

## Known gaps

- No payment processor is wired up. `method: 'recorded'` marks the fee as captured
  off-platform. Slot a PSP in by adding its intent id to the ledger doc and
  moving `paidAt` to the webhook.
- `formatCurrency` in `validation.ts` rounds to whole dollars, so fee lines use
  `formatCurrencyPrecise` instead. Don't swap them back.
- Rules validate `authorizationFeeRate == 0.025` as a literal. Changing the rate
  in `fees.ts` means updating that literal and the two `250` literals in the
  rules too.
- The `approvedAmount` KPI in ClientPortal still sums `requestedAmount` and does
  not account for fees collected.

## Manual QA

- [ ] Approve an application, open Withdraw — breakdown, fee and total show, button disabled
- [ ] Tick the box — button enables
- [ ] Pay — toast, receipt view, `fundsReleased` false
- [ ] Release — button disappears, `fundsReleased` true
- [ ] Reload — fee and total persist in the detail modal
- [ ] Fee of $10,000 grant is exactly $250.00, total $10,250.00
- [ ] Odd amount, e.g. $333.33 → fee $8.34 (ceil), total $341.67
- [ ] Second device cannot pay the fee twice
- [ ] Unapproved application has no Withdraw action
