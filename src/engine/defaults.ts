import type { Applicant, Policy } from "./types"

// A sample policy for a fictional small-ticket lender. The numbers are illustrative, not advice.
export const defaultPolicy: Policy = {
  name: "Starter micro-loan",
  annualRate: 0.24,
  baseScore: 500,
  approveAt: 620,
  referAt: 560,
  knockouts: [
    { id: "identity", label: "Identity must be verified", enabled: true },
    { id: "device", label: "Device must match history", enabled: false },
    { id: "maxDti", label: "Repayments within income limit", enabled: true, limit: 0.5 },
    { id: "maxAmount", label: "Within product maximum", enabled: true, limit: 5_000_000 },
  ],
  factors: [
    {
      key: "onTimeRate",
      label: "Repayment record",
      weight: 1,
      bands: [
        { min: 0.95, points: 70, reason: "Pays almost every instalment on time" },
        { min: 0.85, max: 0.95, points: 35, reason: "Mostly pays on time" },
        { min: 0.7, max: 0.85, points: -20, reason: "Often pays late" },
        { max: 0.7, points: -70, reason: "Usually pays late" },
      ],
    },
    {
      key: "pastLoans",
      label: "Borrowing history",
      weight: 1,
      bands: [
        { max: 1, points: -10, reason: "No loans repaid yet, so no track record" },
        { min: 1, max: 3, points: 15, reason: "Has repaid a loan before" },
        { min: 3, points: 30, reason: "Has repaid several loans" },
      ],
    },
    {
      key: "debtToIncome",
      label: "Affordability",
      weight: 1,
      bands: [
        { max: 0.2, points: 50, reason: "Repayments are a small share of income" },
        { min: 0.2, max: 0.35, points: 20, reason: "Repayments are manageable" },
        { min: 0.35, max: 0.45, points: -25, reason: "Repayments would stretch income" },
        { min: 0.45, points: -60, reason: "Repayments would take most spare income" },
      ],
    },
    {
      key: "loanToIncome",
      label: "Loan size vs income",
      weight: 1,
      bands: [
        { max: 1, points: 20, reason: "Loan is under one month's income" },
        { min: 1, max: 3, points: 0, reason: "Loan is one to three months' income" },
        { min: 3, points: -30, reason: "Loan is large relative to income" },
      ],
    },
    {
      key: "monthsEmployed",
      label: "Income stability",
      weight: 1,
      bands: [
        { max: 6, points: -20, reason: "Current income source is new" },
        { min: 6, max: 24, points: 10, reason: "Steady income for over six months" },
        { min: 24, points: 30, reason: "Steady income for two years or more" },
      ],
    },
    {
      key: "mobileMoneyMonths",
      label: "Mobile-money history",
      weight: 1,
      bands: [
        { max: 6, points: -15, reason: "Little transaction history to learn from" },
        { min: 6, max: 24, points: 10, reason: "A useful transaction history" },
        { min: 24, points: 20, reason: "Long transaction history" },
      ],
    },
  ],
}

// Fictional people. Any resemblance to real applicants is coincidental.
export const presets: Applicant[] = [
  {
    name: "Steady trader",
    monthlyIncome: 1_800_000,
    monthlyDebt: 150_000,
    requestedAmount: 1_500_000,
    termMonths: 6,
    monthsEmployed: 36,
    mobileMoneyMonths: 48,
    pastLoans: 4,
    onTimeRate: 0.97,
    identityVerified: true,
    deviceConsistent: true,
  },
  {
    name: "First-time borrower",
    monthlyIncome: 900_000,
    monthlyDebt: 0,
    requestedAmount: 1_200_000,
    termMonths: 6,
    monthsEmployed: 10,
    mobileMoneyMonths: 14,
    pastLoans: 0,
    onTimeRate: 0.9,
    identityVerified: true,
    deviceConsistent: true,
  },
  {
    name: "Stretched household",
    monthlyIncome: 1_100_000,
    monthlyDebt: 300_000,
    requestedAmount: 2_000_000,
    termMonths: 12,
    monthsEmployed: 30,
    mobileMoneyMonths: 40,
    pastLoans: 2,
    onTimeRate: 0.82,
    identityVerified: true,
    deviceConsistent: true,
  },
  {
    name: "Unverified applicant",
    monthlyIncome: 2_500_000,
    monthlyDebt: 100_000,
    requestedAmount: 1_000_000,
    termMonths: 6,
    monthsEmployed: 48,
    mobileMoneyMonths: 60,
    pastLoans: 5,
    onTimeRate: 0.99,
    identityVerified: false,
    deviceConsistent: false,
  },
]
