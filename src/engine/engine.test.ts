import { describe, expect, it } from "vitest"
import { decide, decisionRecord, monthlyInstallment, policyVersion, scoreFactor } from "./engine"
import { defaultPolicy, presets } from "./defaults"
import type { Applicant, Policy } from "./types"

const clone = <T,>(x: T): T => structuredClone(x)
const preset = (name: string): Applicant => clone(presets.find((p) => p.name === name)!)

describe("monthlyInstallment", () => {
  it("splits evenly with no interest", () => {
    expect(monthlyInstallment(1200, 0, 12)).toBe(100)
  })
  it("matches the standard amortisation formula", () => {
    // 1,000,000 over 12 months at 24% a year → ~94,560 a month
    expect(Math.round(monthlyInstallment(1_000_000, 0.24, 12))).toBe(94_560)
  })
})

describe("scoreFactor", () => {
  const factor = defaultPolicy.factors.find((f) => f.key === "onTimeRate")!
  it("uses the first matching band, min inclusive and max exclusive", () => {
    expect(scoreFactor(factor, 0.95).points).toBe(70)
    expect(scoreFactor(factor, 0.9499).points).toBe(35)
  })
  it("applies the factor weight", () => {
    expect(scoreFactor({ ...factor, weight: 0.5 }, 0.97).points).toBe(35)
  })
})

describe("decide", () => {
  it("approves the steady trader", () => {
    expect(decide(preset("Steady trader"), defaultPolicy).outcome).toBe("APPROVE")
  })

  it("never approves someone who fails a knockout, however good the score", () => {
    const d = decide(preset("Unverified applicant"), defaultPolicy)
    expect(d.outcome).toBe("DECLINE")
    expect(d.knockedOut.map((k) => k.id)).toEqual(["identity"])
    expect(d.suggestions).toEqual([])
  })

  it("skips knockouts that are switched off", () => {
    const policy = clone(defaultPolicy)
    policy.knockouts = policy.knockouts.map((k) => ({ ...k, enabled: false }))
    expect(decide(preset("Unverified applicant"), policy).knockedOut).toEqual([])
  })

  it("score equals the base plus every contribution", () => {
    const d = decide(preset("Stretched household"), defaultPolicy)
    const sum = d.contributions.reduce((s, c) => s + c.points, 0)
    expect(d.score).toBe(defaultPolicy.baseScore + sum)
  })

  it("suggests changes that raise the score, and each one does what it says", () => {
    const applicant = preset("Stretched household")
    const d = decide(applicant, defaultPolicy)
    expect(d.outcome).toBe("DECLINE")
    expect(d.suggestions.length).toBeGreaterThan(0)
    // An outcome-changing suggestion is listed first
    expect(d.suggestions[0].changesOutcome).toBe(true)
    for (const s of d.suggestions) {
      expect(s.newScore).toBeGreaterThan(d.score)
      expect(s.changesOutcome).toBe(s.newOutcome !== d.outcome)
      // Re-score with only that feature changed
      const c = defaultPolicy.factors.find((f) => f.key === s.key)!
      const before = d.contributions.find((x) => x.key === s.key)!.points
      const after = scoreFactor(c, s.to).points
      expect(d.score - before + after).toBe(s.newScore)
    }
  })

  it("gives no suggestions once approved", () => {
    expect(decide(preset("Steady trader"), defaultPolicy).suggestions).toEqual([])
  })
})

describe("audit record", () => {
  it("changes version when the policy changes, and only then", () => {
    const changed: Policy = { ...clone(defaultPolicy), approveAt: 630 }
    expect(policyVersion(defaultPolicy)).toBe(policyVersion(clone(defaultPolicy)))
    expect(policyVersion(changed)).not.toBe(policyVersion(defaultPolicy))
  })

  it("replays to the same decision", () => {
    const rec = decisionRecord(preset("Stretched household"), defaultPolicy, new Date("2026-12-03T10:00:00Z"))
    expect(rec.decidedAt).toBe("2026-12-03T10:00:00.000Z")
    expect(decide(rec.applicant, defaultPolicy)).toEqual(rec.decision)
  })
})
