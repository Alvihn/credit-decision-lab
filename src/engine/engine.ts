import type {
  Applicant,
  Band,
  Contribution,
  Decision,
  DecisionRecord,
  Factor,
  Features,
  Outcome,
  Policy,
  Suggestion,
} from "./types"

// Standard amortised monthly payment.
export function monthlyInstallment(amount: number, annualRate: number, months: number): number {
  if (months <= 0) return amount
  const r = annualRate / 12
  if (r === 0) return amount / months
  return (amount * r) / (1 - Math.pow(1 + r, -months))
}

export function computeFeatures(a: Applicant, policy: Policy): Features {
  const installment = monthlyInstallment(a.requestedAmount, policy.annualRate, a.termMonths)
  const income = Math.max(a.monthlyIncome, 1)
  return {
    installment,
    debtToIncome: (a.monthlyDebt + installment) / income,
    loanToIncome: a.requestedAmount / income,
    monthsEmployed: a.monthsEmployed,
    mobileMoneyMonths: a.mobileMoneyMonths,
    pastLoans: a.pastLoans,
    onTimeRate: a.onTimeRate,
  }
}

export function inBand(value: number, band: Band): boolean {
  return (band.min === undefined || value >= band.min) && (band.max === undefined || value < band.max)
}

export function scoreFactor(factor: Factor, value: number): Contribution {
  const band = factor.bands.find((b) => inBand(value, b))
  return {
    key: factor.key,
    label: factor.label,
    value,
    points: band ? Math.round(band.points * factor.weight) : 0,
    reason: band ? band.reason : "No band matched",
  }
}

export function outcomeFor(score: number, policy: Policy): Outcome {
  if (score >= policy.approveAt) return "APPROVE"
  if (score >= policy.referAt) return "REFER"
  return "DECLINE"
}

const RANK: Record<Outcome, number> = { DECLINE: 0, REFER: 1, APPROVE: 2 }

function knockouts(a: Applicant, f: Features, policy: Policy): Decision["knockedOut"] {
  const out: Decision["knockedOut"] = []
  for (const k of policy.knockouts) {
    if (!k.enabled) continue
    switch (k.id) {
      case "identity":
        if (!a.identityVerified) out.push({ id: k.id, label: k.label, detail: "Identity has not been verified." })
        break
      case "device":
        if (!a.deviceConsistent) out.push({ id: k.id, label: k.label, detail: "Applying from a device never seen for this person." })
        break
      case "maxDti":
        if (f.debtToIncome > k.limit)
          out.push({
            id: k.id,
            label: k.label,
            detail: `Repayments would take ${pct(f.debtToIncome)} of income; the limit is ${pct(k.limit)}.`,
          })
        break
      case "maxAmount":
        if (a.requestedAmount > k.limit)
          out.push({ id: k.id, label: k.label, detail: `Requested ${ugx(a.requestedAmount)}; the product maximum is ${ugx(k.limit)}.` })
        break
    }
  }
  return out
}

// Score only (no knockouts, no suggestions). Used by decide() and by the counterfactual search.
function scoreOf(features: Features, policy: Policy): { score: number; contributions: Contribution[] } {
  const contributions = policy.factors.map((factor) => scoreFactor(factor, features[factor.key]))
  const score = policy.baseScore + contributions.reduce((sum, c) => sum + c.points, 0)
  return { score, contributions }
}

// For each factor, find the nearest band that scores higher than the current one and report what the
// score and outcome would be if only that factor moved there. Prefers a band that changes the outcome;
// otherwise the nearest gain. Tells a reviewer what the decision hinges on.
function suggest(features: Features, policy: Policy, current: Outcome): Suggestion[] {
  if (current === "APPROVE") return []
  const base = scoreOf(features, policy)
  const result: Suggestion[] = []
  for (const factor of policy.factors) {
    const value = features[factor.key]
    const now = scoreFactor(factor, value).points
    let best: Suggestion | null = null
    for (const band of factor.bands) {
      const points = Math.round(band.points * factor.weight)
      if (points <= now) continue
      // The value nearest to the current one that falls inside this band
      const step = STEP[factor.key]
      const target =
        band.min !== undefined && value < band.min
          ? band.min
          : band.max !== undefined && value >= band.max
            ? +(band.max - step).toFixed(2)
            : value
      const newScore = base.score - now + points
      const newOutcome = outcomeFor(newScore, policy)
      const candidate = { key: factor.key, label: factor.label, from: value, to: target, newScore, newOutcome, changesOutcome: RANK[newOutcome] > RANK[current] }
      const better =
        !best ||
        (candidate.changesOutcome && !best.changesOutcome) ||
        (candidate.changesOutcome === best.changesOutcome && Math.abs(target - value) < Math.abs(best.to - best.from))
      if (better) best = candidate
    }
    if (best) result.push(best)
  }
  return result.sort((x, y) => Number(y.changesOutcome) - Number(x.changesOutcome) || y.newScore - x.newScore)
}

// Smallest meaningful change per feature: ratios move in hundredths, counts in whole units.
const STEP: Record<keyof Features, number> = {
  installment: 1000,
  debtToIncome: 0.01,
  loanToIncome: 0.01,
  monthsEmployed: 1,
  mobileMoneyMonths: 1,
  pastLoans: 1,
  onTimeRate: 0.01,
}

export function decide(a: Applicant, policy: Policy): Decision {
  const features = computeFeatures(a, policy)
  const { score, contributions } = scoreOf(features, policy)
  const knockedOut = knockouts(a, features, policy)
  const outcome: Outcome = knockedOut.length ? "DECLINE" : outcomeFor(score, policy)
  return {
    outcome,
    score,
    features,
    contributions,
    knockedOut,
    suggestions: knockedOut.length ? [] : suggest(features, policy, outcome),
  }
}

// Short stable fingerprint of a policy, so every record says exactly which rules produced it.
export function policyVersion(policy: Policy): string {
  const text = JSON.stringify(policy)
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, "0")
}

export function decisionRecord(a: Applicant, policy: Policy, now = new Date()): DecisionRecord {
  return {
    decidedAt: now.toISOString(),
    policyName: policy.name,
    policyVersion: policyVersion(policy),
    applicant: a,
    decision: decide(a, policy),
  }
}

export const pct = (x: number) => `${Math.round(x * 100)}%`
export const ugx = (x: number) => `UGX ${Math.round(x).toLocaleString("en-US")}`
