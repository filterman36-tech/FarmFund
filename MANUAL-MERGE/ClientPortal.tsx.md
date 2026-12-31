# ClientPortal.tsx — merge snippets

`web_scrape` hit its rate limit before the full file could be captured, so this file
ships as three surgical edits instead of a full replacement. Nothing else in the
file changes.

## 1. Props

Add to `ClientPortalProps` and to the destructured parameter list:

```ts
  onOpenWithdrawal: (app: GrantApplication) => void;
```

## 2. Row actions

Inside `filteredApplications.map((app) => ...)`, in the `<span className="inline-flex items-center gap-3 text-xs font-medium">`
action group, immediately before the existing `View` button:

```tsx
            {app.status === 'approved' && (
              <button
                type="button"
                onClick={() => onOpenWithdrawal(app)}
                className="text-forest hover:underline cursor-pointer"
              >
                {app.feeStatus === 'paid' ? (app.fundsReleased ? 'Released' : 'Release') : 'Withdraw'}
              </button>
            )}
```

## 3. Detail modal breakdown

In the application detail modal `<dl className="grid grid-cols-2 gap-4 py-4 border-y border-line text-sm">`,
immediately after the `Grower Cost-Share` cell:

```tsx
              <div>
                <dt className="text-xs text-muted">Authorization fee (2.5%)</dt>
                <dd className="font-mono text-ink tabular-nums mt-0.5">
                  {selectedApp.feeStatus === 'paid'
                    ? formatCurrencyPrecise(selectedApp.authorizationFeeCents)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Total charged</dt>
                <dd className="font-mono text-ink tabular-nums mt-0.5">
                  {selectedApp.feeStatus === 'paid'
                    ? formatCurrencyPrecise(selectedApp.totalChargeCents)
                    : '—'}
                </dd>
              </div>
```

## 4. Import

Add alongside the existing `../lib/validation` import:

```ts
import { formatCurrencyPrecise } from '../lib/fees';
```

## Note on legacy documents

Applications created before this change have no fee fields. Firestore rules only
validate the fields present on write, so existing docs stay readable. In the UI,
`feeStatus` will be `undefined` — which is falsy, so it correctly reads as unpaid.
The first fee payment stamps all six fields.
