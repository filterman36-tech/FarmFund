# firestore.rules — merge snippets

Four edits. Order matters only in that all four must land together; the rules are
rejected if `hasOnly` and the field checks disagree.

## 1. Add keys to BOTH lists in isValidGrantApplication

In the `hasAll([...])` array and in the `hasOnly([...])` array, after `'updatedAt'`:

```
        'authorizationFeeRate', 'authorizationFeeCents', 'totalChargeCents',
        'feeStatus', 'feePaidAt', 'fundsReleased',
```

## 2. Field validation

Immediately before `data.createdAt is timestamp;` at the end of `isValidGrantApplication`:

```
      data.authorizationFeeRate is number && data.authorizationFeeRate >= 0 && data.authorizationFeeRate <= 0.1 &&
      data.authorizationFeeCents is number && data.authorizationFeeCents >= 0 && data.authorizationFeeCents <= 500000 &&
      data.totalChargeCents is number && data.totalChargeCents >= 0 && data.totalChargeCents <= 600000 &&
      data.feeStatus is string && data.feeStatus in ['unpaid', 'paid'] &&
      (data.feePaidAt == null || data.feePaidAt is timestamp) &&
      data.fundsReleased is bool &&
```

## 3. Applicant allow-lists

In the `allow update` clause, append the six keys to the `affectedKeys().hasOnly([...])`
array in **action 2** and **action 3**.

Then insert two new actions after action 4 (the withdraw action), before the closing `);`:

```
          ||

          // Action 5: Applicant pays the 2.5% authorization fee on an approved grant
          (existing().applicantUid == request.auth.uid &&
            existing().status == 'approved' &&
            existing().feeStatus == 'unpaid' &&
            incoming().status == 'approved' &&
            incoming().feeStatus == 'paid' &&
            incoming().fundsReleased == false &&
            incoming().feePaidAt == request.time &&
            incoming().authorizationFeeRate == 0.025 &&
            incoming().authorizationFeeCents == math.ceil(incoming().requestedAmount * 2.5) &&
            incoming().totalChargeCents == incoming().authorizationFeeCents + math.round(incoming().requestedAmount * 100) &&
            incoming().diff(existing()).affectedKeys().hasOnly([
              'authorizationFeeRate', 'authorizationFeeCents', 'totalChargeCents',
              'feeStatus', 'feePaidAt', 'updatedAt'
            ])) ||

          // Action 6: Applicant releases grant funds, only after the fee is paid
          (existing().applicantUid == request.auth.uid &&
            existing().feeStatus == 'paid' &&
            existing().fundsReleased == false &&
            incoming().feeStatus == 'paid' &&
            incoming().fundsReleased == true &&
            incoming().diff(existing()).affectedKeys().hasOnly(['fundsReleased', 'updatedAt']))
```

## 4. New immutable ledger collection

Add as a sibling of `match /applications/{applicationId}`, inside `match /databases/{database}/documents`:

```
    // ------------------------------------------------------------------
    // /withdrawals/{withdrawalId} (Authorization fee ledger, immutable)
    // ------------------------------------------------------------------
    match /withdrawals/{withdrawalId} {
      allow get: if isSignedIn() &&
        (existing().ownerUid == request.auth.uid || isAdmin());

      allow list: if isSignedIn() &&
        (existing().ownerUid == request.auth.uid || isAdmin());

      allow create: if isVerified() &&
        withdrawalId == 'wth_' + incoming().applicationId &&
        incoming().ownerUid == request.auth.uid &&
        incoming().grantAmountCents is number && incoming().grantAmountCents > 0 &&
        incoming().authorizationFeeCents is number &&
        incoming().authorizationFeeCents == math.ceil(incoming().grantAmountCents * 250 / 10000) &&
        incoming().totalChargeCents == incoming().grantAmountCents + incoming().authorizationFeeCents &&
        incoming().authorizationFeeRate == 0.025 &&
        incoming().authorizationFeeRateBps == 250 &&
        incoming().disclosureText is string && incoming().disclosureText.size() >= 20 &&
        incoming().receiptCode is string && incoming().receiptCode.matches('^FFA-[0-9]{4}-[A-Z0-9]{4,8}$') &&
        incoming().paidAt == request.time;

      allow update, delete: if false;
    }
```

## Portability note

`math.ceil` is available in the Firestore rules `math` namespace. If your emulator
version rejects `math.round`, replace
`incoming().authorizationFeeCents + math.round(incoming().requestedAmount * 100)`
with `incoming().authorizationFeeCents + math.floor(incoming().requestedAmount * 100 + 0.5)`.

The rules recompute the fee independently of the client, so a tampered
`authorizationFeeCents` cannot be written.
