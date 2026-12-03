# Explainable Credit Decisions — Lab.01

**Live demo:** https://alvihn.github.io/credit-decision-lab/

A small lending decision engine where **the rules are data, not code**. Change a fictional borrower or the lending policy and watch the decision, every reason behind it, and its audit record update instantly. Everything runs in the browser.

## What it shows

- **Policy as data.** Thresholds, knockout rules and scored factors live in one JSON object (`src/engine/defaults.ts`). Reviewers can tune weights and limits without touching the engine.
- **Explanations, not just a score.** Each factor reports its points and a plain-English reason. The headline names the factor that mattered most.
- **Knockouts before scoring.** Hard rules (identity not verified, repayments over the income limit, amount over the product maximum) decline outright, whatever the score.
- **What would change it.** For each factor, the nearest change that raises the score, and whether that change alone would change the outcome. Changes the applicant controls have a *Try* button.
- **Auditability.** Every decision produces a record with the inputs, derived numbers, reasons and a fingerprint of the exact policy used, so it can be replayed later. Download it as JSON.
- **No protected attributes.** The applicant model has no sex, age, religion, ethnicity or marital status. The policy can only see capacity to repay and behaviour.

## How it works

```
Applicant ──► computeFeatures ──► knockouts ──► scored factors ──► outcome
                (installment,        (decline       (bands × weight)    APPROVE / REFER / DECLINE
                 debt-to-income…)     outright)                          + reasons + suggestions
                                                                          + audit record (policy fingerprint)
```

- `src/engine/engine.ts`: the pure decision engine (no UI, no I/O)
- `src/engine/types.ts`: applicant, policy, decision and record types
- `src/engine/defaults.ts`: the sample policy and fictional applicants
- `src/engine/engine.test.ts`: tests (amortisation, band edges, knockouts, suggestions, replayable records)
- `src/App.tsx`: the interactive page

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # engine tests
npm run build    # production build in dist/
```

Built with React, TypeScript and Vite. Deployed to GitHub Pages by `.github/workflows/pages.yml`.

## Disclaimer

All applicants, amounts and policy numbers are fictional and illustrative. This is a demonstration of a decision-system pattern, not financial advice or a production credit model.

---

Built by [Alvin Tamale](https://alvihn.github.io/alvihn-portfolio/).
