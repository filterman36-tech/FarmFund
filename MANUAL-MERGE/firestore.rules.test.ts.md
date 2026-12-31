# firestore.rules.test.ts — merge snippets

Append inside the existing `describe` block for applications, after seeding an
approved application at `requestedAmount: 100` with `feeStatus: 'unpaid'`.

```ts
  it('accepts a correctly calculated 2.5% authorization fee', async () => {
    await assertSucceeds(
      updateDoc(doc(db, 'applications', 'app_fee_test'), {
        authorizationFeeRate: 0.025,
        authorizationFeeCents: 250,
        totalChargeCents: 10250,
        feeStatus: 'paid',
        feePaidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('rejects a fee that is not 2.5% of the grant amount', async () => {
    await assertFails(
      updateDoc(doc(db, 'applications', 'app_fee_test'), {
        authorizationFeeRate: 0.025,
        authorizationFeeCents: 100,
        totalChargeCents: 10100,
        feeStatus: 'paid',
        feePaidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('blocks funds release while the fee is unpaid', async () => {
    await assertFails(
      updateDoc(doc(db, 'applications', 'app_fee_test'), {
        fundsReleased: true,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('allows funds release once the fee is paid', async () => {
    await assertSucceeds(
      updateDoc(doc(db, 'applications', 'app_fee_test'), {
        fundsReleased: true,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('rejects a withdrawal ledger record with mismatched fee math', async () => {
    await assertFails(
      setDoc(doc(db, 'withdrawals', 'wth_app_fee_test'), {
        applicationId: 'app_fee_test',
        ownerUid: testUid,
        referenceCode: 'FFN-2026-ABCDEF',
        grantId: 'grant_1',
        grantTitle: 'Test Grant',
        grantAmountCents: 10000,
        authorizationFeeCents: 200,
        authorizationFeeRate: 0.025,
        authorizationFeeRateBps: 250,
        totalChargeCents: 10200,
        disclosureText: 'A 2.5% authorization fee applies to cover transaction authorization and processing.',
        receiptCode: 'FFA-2026-ABCDEF',
        method: 'recorded',
        paidAt: serverTimestamp(),
      }),
    );
  });

  it('keeps the withdrawal ledger immutable', async () => {
    await assertFails(
      updateDoc(doc(db, 'withdrawals', 'wth_app_fee_test'), {
        authorizationFeeCents: 1,
      }),
    );
  });
```
