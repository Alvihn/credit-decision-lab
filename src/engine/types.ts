// A fictional applicant. Deliberately no protected attributes (sex, age, religion, ethnicity,
// marital status): the policy can only see behaviour and capacity to repay.
export type Applicant = {
  name: string
  monthlyIncome: number // UGX
  monthlyDebt: number // existing repayments, UGX / month
  requestedAmount: number // UGX
  termMonths: number
  monthsEmployed: number // at current income source
  mobileMoneyMonths: number // length of mobile-money history
  pastLoans: number // loans fully repaid before
  onTimeRate: number // 0–1, share of past instalments paid on time
  identityVerified: boolean
  deviceConsistent: boolean // applying from a device seen before for this person
}

// Derived numbers the policy scores on. Computed once, shown to the user, stored in the record.
export type Features = {
  installment: number // monthly repayment for the requested loan
  debtToIncome: number // (existing debt + new installment) / income
  loanToIncome: number // requested amount / monthly income
  monthsEmployed: number
  mobileMoneyMonths: number
  pastLoans: number
  onTimeRate: number
}

export type FeatureKey = keyof Features

// One scored factor: the first band whose range contains the value gives the points.
export type Band = {
  min?: number // inclusive
  max?: number // exclusive
  points: number
  reason: string
}

export type Factor = {
  key: FeatureKey
  label: string
  weight: number // multiplier on band points, so a reviewer can tune importance without rewriting bands
  bands: Band[]
}

// A knockout declines outright, whatever the score.
export type Knockout =
  | { id: "identity"; label: string; enabled: boolean }
  | { id: "device"; label: string; enabled: boolean }
  | { id: "maxDti"; label: string; enabled: boolean; limit: number }
  | { id: "maxAmount"; label: string; enabled: boolean; limit: number }

export type Policy = {
  name: string
  annualRate: number // e.g. 0.24 for 24% a year, used to compute the installment
  baseScore: number
  approveAt: number
  referAt: number
  knockouts: Knockout[]
  factors: Factor[]
}

export type Outcome = "APPROVE" | "REFER" | "DECLINE"

export type Contribution = {
  key: FeatureKey
  label: string
  value: number
  points: number // after weight
  reason: string
}

export type Suggestion = {
  key: FeatureKey
  label: string
  from: number
  to: number
  newScore: number
  newOutcome: Outcome
  changesOutcome: boolean // false = raises the score but not enough on its own
}

export type Decision = {
  outcome: Outcome
  score: number
  features: Features
  contributions: Contribution[]
  knockedOut: { id: Knockout["id"]; label: string; detail: string }[]
  // Nearest single-factor change that raises the score, one per factor
  suggestions: Suggestion[]
}

// What gets stored for audit: enough to replay the decision exactly.
export type DecisionRecord = {
  decidedAt: string
  policyName: string
  policyVersion: string
  applicant: Applicant
  decision: Decision
}
