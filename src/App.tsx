import { useMemo, useState } from "react"
import { decisionRecord, pct, policyVersion, ugx } from "./engine/engine"
import { defaultPolicy, presets } from "./engine/defaults"
import type { Applicant, Contribution, Decision, FeatureKey, Knockout, Outcome, Policy, Suggestion } from "./engine/types"

const PORTFOLIO = "https://alvihn.github.io/alvihn-portfolio/"
const REPO = "https://github.com/Alvihn/credit-decision-lab"

const clone = <T,>(x: T): T => structuredClone(x)

// How each feature is shown to a person
const FORMAT: Record<FeatureKey, (v: number) => string> = {
  installment: ugx,
  debtToIncome: pct,
  loanToIncome: (v) => `${v.toFixed(2)}× monthly income`,
  monthsEmployed: (v) => `${v} months`,
  mobileMoneyMonths: (v) => `${v} months`,
  pastLoans: (v) => `${v} repaid`,
  onTimeRate: pct,
}

// Features that map one-to-one onto an applicant input, so a suggestion can be tried directly
const DIRECT: Partial<Record<FeatureKey, "onTimeRate" | "pastLoans" | "monthsEmployed" | "mobileMoneyMonths">> = {
  onTimeRate: "onTimeRate",
  pastLoans: "pastLoans",
  monthsEmployed: "monthsEmployed",
  mobileMoneyMonths: "mobileMoneyMonths",
}

type SetField = <K extends keyof Applicant>(key: K, value: Applicant[K]) => void

export default function App() {
  const [applicant, setApplicant] = useState<Applicant>(() => clone(presets[0]))
  const [policy, setPolicy] = useState<Policy>(() => clone(defaultPolicy))

  const record = useMemo(() => decisionRecord(applicant, policy), [applicant, policy])
  const version = record.policyVersion
  const edited = version !== policyVersion(defaultPolicy)

  const set: SetField = (key, value) => setApplicant((a) => ({ ...a, [key]: value }))

  return (
    <div className="page">
      <header className="top">
        <a href={PORTFOLIO} className="brand mono">← ALVIN TAMALE</a>
        <span className="mono top__tag">LAB.01</span>
        <a href={REPO} className="mono top__link" target="_blank" rel="noreferrer">SOURCE ↗</a>
      </header>

      <section className="intro">
        <p className="eyebrow">LAB.01 · EXPLAINABLE CREDIT DECISIONS</p>
        <h1>
          Every decision, <em>explained.</em>
        </h1>
        <p className="lead">
          A small lending engine where the rules are data, not code. Change the borrower or the policy and watch the
          decision, its reasons and its audit record update. All people and numbers are fictional.
        </p>
      </section>

      <main className="grid">
        <ApplicantPanel applicant={applicant} set={set} load={(p) => setApplicant(clone(p))} />
        <DecisionPanel
          decision={record.decision}
          policy={policy}
          applicant={applicant}
          record={record}
          onTry={(s) => {
            const field = DIRECT[s.key]
            if (field) set(field, s.to)
          }}
        />
        <PolicyPanel policy={policy} setPolicy={setPolicy} version={version} edited={edited} />
      </main>

      <footer className="foot mono">
        <span>Fictional data · Illustrative policy · Not financial advice</span>
        <span>
          Built by <a href={PORTFOLIO}>Alvin Tamale</a> · <a href={REPO}>Source on GitHub</a>
        </span>
      </footer>
    </div>
  )
}

/* ───────────── Applicant ───────────── */

function ApplicantPanel({ applicant: a, set, load }: { applicant: Applicant; set: SetField; load: (p: Applicant) => void }) {
  return (
    <section className="panel" aria-labelledby="applicant-h">
      <PanelHead index="01" id="applicant-h">APPLICANT</PanelHead>

      <div className="presets" role="group" aria-label="Sample applicants">
        {presets.map((p) => (
          <button
            key={p.name}
            type="button"
            className={`chip ${p.name === a.name ? "is-on" : ""}`}
            aria-pressed={p.name === a.name}
            onClick={() => load(p)}
          >
            {p.name}
          </button>
        ))}
      </div>

      <fieldset>
        <legend className="mono">LOAN</legend>
        <Money label="Amount requested" value={a.requestedAmount} onChange={(v) => set("requestedAmount", v)} />
        <Num label="Term" unit="months" value={a.termMonths} min={1} max={36} onChange={(v) => set("termMonths", v)} />
      </fieldset>

      <fieldset>
        <legend className="mono">CAPACITY</legend>
        <Money label="Monthly income" value={a.monthlyIncome} onChange={(v) => set("monthlyIncome", v)} />
        <Money label="Existing monthly repayments" value={a.monthlyDebt} onChange={(v) => set("monthlyDebt", v)} />
        <Num label="At current income source" unit="months" value={a.monthsEmployed} min={0} max={480} onChange={(v) => set("monthsEmployed", v)} />
      </fieldset>

      <fieldset>
        <legend className="mono">BEHAVIOUR</legend>
        <Num label="Loans repaid before" value={a.pastLoans} min={0} max={50} onChange={(v) => set("pastLoans", v)} />
        <label className="field">
          <span>
            Instalments paid on time <b>{pct(a.onTimeRate)}</b>
          </span>
          <input type="range" min={0} max={1} step={0.01} value={a.onTimeRate} onChange={(e) => set("onTimeRate", +e.target.value)} />
        </label>
        <Num label="Mobile-money history" unit="months" value={a.mobileMoneyMonths} min={0} max={240} onChange={(v) => set("mobileMoneyMonths", v)} />
      </fieldset>

      <fieldset>
        <legend className="mono">CHECKS</legend>
        <Toggle label="Identity verified" checked={a.identityVerified} onChange={(v) => set("identityVerified", v)} />
        <Toggle label="Device seen before" checked={a.deviceConsistent} onChange={(v) => set("deviceConsistent", v)} />
      </fieldset>

      <p className="note">No sex, age, religion, ethnicity or marital status: the policy only sees capacity and behaviour.</p>
    </section>
  )
}

/* ───────────── Decision ───────────── */

function DecisionPanel({
  decision: d,
  policy,
  applicant,
  record,
  onTry,
}: {
  decision: Decision
  policy: Policy
  applicant: Applicant
  record: ReturnType<typeof decisionRecord>
  onTry: (s: Suggestion) => void
}) {
  const [showRecord, setShowRecord] = useState(false)
  const download = () => {
    const blob = new Blob([JSON.stringify(record, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `decision-${record.policyVersion}-${applicant.name.toLowerCase().replace(/\W+/g, "-")}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className={`panel panel--decision is-${d.outcome.toLowerCase()}`} aria-labelledby="decision-h">
      <PanelHead index="02" id="decision-h">DECISION</PanelHead>

      <div className="verdict" aria-live="polite">
        <span className="verdict__label mono">OUTCOME</span>
        <strong className="verdict__value">{d.outcome}</strong>
        <span className="verdict__sub">{summary(d)}</span>
      </div>

      <ScoreBar score={d.score} policy={policy} />

      <dl className="facts">
        <div>
          <dt className="mono">MONTHLY REPAYMENT</dt>
          <dd>{ugx(d.features.installment)}</dd>
        </div>
        <div>
          <dt className="mono">INCOME COMMITTED</dt>
          <dd>{pct(d.features.debtToIncome)}</dd>
        </div>
      </dl>

      {d.knockedOut.length > 0 && (
        <div className="block">
          <h3 className="mono">STOPPED BY A RULE</h3>
          <ul className="knocks">
            {d.knockedOut.map((k) => (
              <li key={k.id}>
                <b>{k.label}.</b> {k.detail}
              </li>
            ))}
          </ul>
          <p className="note">A failed rule declines the application whatever the score, so no score-based suggestions are shown.</p>
        </div>
      )}

      <div className="block">
        <h3 className="mono">WHY · STARTS AT {policy.baseScore}</h3>
        <ul className="contribs">
          {[...d.contributions]
            .sort((x, y) => Math.abs(y.points) - Math.abs(x.points))
            .map((c) => (
              <ContributionRow key={c.key} c={c} />
            ))}
        </ul>
      </div>

      {d.suggestions.length > 0 && (
        <div className="block">
          <h3 className="mono">WHAT WOULD CHANGE IT</h3>
          <ul className="suggests">
            {d.suggestions.map((s) => (
              <li key={s.key} className={s.changesOutcome ? "is-key" : ""}>
                <span>
                  <b>{s.label}</b>: {FORMAT[s.key](s.from)} → {FORMAT[s.key](s.to)}
                  <small>
                    score {s.newScore}
                    {s.changesOutcome ? ` · becomes ${s.newOutcome}` : " · not enough on its own"}
                  </small>
                </span>
                {DIRECT[s.key] && (
                  <button type="button" className="mini" onClick={() => onTry(s)} aria-label={`Try ${s.label} at ${FORMAT[s.key](s.to)}`}>
                    Try
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="block">
        <h3 className="mono">AUDIT RECORD</h3>
        <p className="note">
          Inputs, derived numbers, every reason and the policy fingerprint <code>{record.policyVersion}</code>: enough to
          replay this decision later.
        </p>
        <div className="row">
          <button type="button" className="btn" onClick={() => setShowRecord((v) => !v)} aria-expanded={showRecord}>
            {showRecord ? "Hide record" : "Show record"}
          </button>
          <button type="button" className="btn btn--ghost" onClick={download}>
            Download JSON ↓
          </button>
        </div>
        {showRecord && <pre className="code">{JSON.stringify(record, null, 2)}</pre>}
      </div>
    </section>
  )
}

function summary(d: Decision): string {
  if (d.knockedOut.length) return `Declined by ${d.knockedOut.length === 1 ? "a rule" : `${d.knockedOut.length} rules`} before scoring.`
  const top = [...d.contributions].sort((x, y) => (d.outcome === "APPROVE" ? y.points - x.points : x.points - y.points))[0]
  const verb: Record<Outcome, string> = { APPROVE: "Approved", REFER: "Sent to a person to review", DECLINE: "Declined" }
  return `${verb[d.outcome]}, score ${d.score}. Biggest factor: ${top.label.toLowerCase()}.`
}

function ScoreBar({ score, policy }: { score: number; policy: Policy }) {
  // 300–800 leaves room for any sensible policy edit
  const lo = 300
  const hi = 800
  const at = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))
  const refer = at(policy.referAt)
  const approve = at(policy.approveAt)
  return (
    <div className="scorebar" role="img" aria-label={`Score ${score}. Refer from ${policy.referAt}, approve from ${policy.approveAt}.`}>
      <div className="scorebar__track">
        <span className="scorebar__zone scorebar__zone--refer" style={{ left: `${refer}%`, width: `${Math.max(0, approve - refer)}%` }} />
        <span className="scorebar__zone scorebar__zone--approve" style={{ left: `${approve}%`, right: 0 }} />
        <span className="scorebar__marker" style={{ left: `${at(score)}%` }}>
          <b>{score}</b>
        </span>
      </div>
      <div className="scorebar__legend mono" aria-hidden="true">
        <span className="is-decline">DECLINE &lt; {Math.min(policy.referAt, policy.approveAt)}</span>
        {policy.referAt < policy.approveAt && (
          <span className="is-refer">
            REFER {policy.referAt}–{policy.approveAt - 1}
          </span>
        )}
        <span className="is-approve">APPROVE {policy.approveAt}+</span>
      </div>
    </div>
  )
}

function ContributionRow({ c }: { c: Contribution }) {
  const width = `${Math.min(100, (Math.abs(c.points) / 80) * 100)}%`
  return (
    <li className={c.points > 0 ? "is-up" : c.points < 0 ? "is-down" : "is-flat"}>
      <div className="contrib__head">
        <span>{c.label}</span>
        <b>{c.points > 0 ? `+${c.points}` : c.points}</b>
      </div>
      <div className="contrib__bar" aria-hidden="true">
        <span style={{ width }} />
      </div>
      <p>
        {c.reason} <small>({FORMAT[c.key](c.value)})</small>
      </p>
    </li>
  )
}

/* ───────────── Policy ───────────── */

function PolicyPanel({
  policy,
  setPolicy,
  version,
  edited,
}: {
  policy: Policy
  setPolicy: React.Dispatch<React.SetStateAction<Policy>>
  version: string
  edited: boolean
}) {
  const [view, setView] = useState<"rules" | "json">("rules")
  const update = (fn: (p: Policy) => void) =>
    setPolicy((p) => {
      const next = clone(p)
      fn(next)
      return next
    })

  return (
    <section className="panel" aria-labelledby="policy-h">
      <PanelHead index="03" id="policy-h">POLICY</PanelHead>

      <div className="version">
        <span className="mono">VERSION</span>
        <code>{version}</code>
        {edited ? (
          <button type="button" className="mini" onClick={() => setPolicy(clone(defaultPolicy))}>
            Reset
          </button>
        ) : (
          <span className="mono version__tag">DEFAULT</span>
        )}
      </div>
      <p className="note">The rules are data. Edit them and the fingerprint changes, so every decision says which rules made it.</p>

      <div className="tabs" role="tablist" aria-label="Policy view">
        <button type="button" role="tab" aria-selected={view === "rules"} onClick={() => setView("rules")}>
          Rules
        </button>
        <button type="button" role="tab" aria-selected={view === "json"} onClick={() => setView("json")}>
          As data (JSON)
        </button>
      </div>

      {view === "json" ? (
        <pre className="code">{JSON.stringify(policy, null, 2)}</pre>
      ) : (
        <>
          <fieldset>
            <legend className="mono">THRESHOLDS</legend>
            <Num label="Approve from score" value={policy.approveAt} min={300} max={800} onChange={(v) => update((p) => void (p.approveAt = v))} />
            <Num label="Refer from score" value={policy.referAt} min={300} max={800} onChange={(v) => update((p) => void (p.referAt = v))} />
            <Num
              label="Interest"
              unit="% a year"
              value={Math.round(policy.annualRate * 100)}
              min={0}
              max={100}
              onChange={(v) => update((p) => void (p.annualRate = v / 100))}
            />
            {policy.referAt > policy.approveAt && <p className="warn">Refer is above approve, so nothing will be referred.</p>}
          </fieldset>

          <fieldset>
            <legend className="mono">RULES THAT DECLINE OUTRIGHT</legend>
            {policy.knockouts.map((k, i) => (
              <KnockoutRow key={k.id} k={k} onChange={(next) => update((p) => void (p.knockouts[i] = next))} />
            ))}
          </fieldset>

          <fieldset>
            <legend className="mono">FACTOR WEIGHTS</legend>
            {policy.factors.map((f, i) => (
              <label className="field" key={f.key}>
                <span>
                  {f.label} <b>{f.weight.toFixed(1)}×</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={f.weight}
                  onChange={(e) => update((p) => void (p.factors[i].weight = +e.target.value))}
                />
              </label>
            ))}
          </fieldset>
        </>
      )}
    </section>
  )
}

function KnockoutRow({ k, onChange }: { k: Knockout; onChange: (k: Knockout) => void }) {
  return (
    <div className="knock-row">
      <Toggle label={k.label} checked={k.enabled} onChange={(enabled) => onChange({ ...k, enabled })} />
      {k.id === "maxDti" && (
        <Num
          label="Max income committed"
          unit="%"
          value={Math.round(k.limit * 100)}
          min={5}
          max={100}
          disabled={!k.enabled}
          onChange={(v) => onChange({ ...k, limit: v / 100 })}
        />
      )}
      {k.id === "maxAmount" && <Money label="Product maximum" value={k.limit} disabled={!k.enabled} onChange={(v) => onChange({ ...k, limit: v })} />}
    </div>
  )
}

/* ───────────── Small inputs ───────────── */

function PanelHead({ index, id, children }: { index: string; id: string; children: React.ReactNode }) {
  return (
    <div className="panel__head mono">
      <span className="panel__index">{index}</span>
      <h2 id={id}>{children}</h2>
      <i aria-hidden="true" />
    </div>
  )
}

function Num(props: { label: string; unit?: string; value: number; min: number; max: number; disabled?: boolean; onChange: (v: number) => void }) {
  return (
    <label className="field field--inline">
      <span>{props.label}</span>
      <span className="input">
        <input
          type="number"
          inputMode="numeric"
          min={props.min}
          max={props.max}
          value={props.value}
          disabled={props.disabled}
          onChange={(e) => {
            const v = e.target.valueAsNumber
            if (!Number.isNaN(v)) props.onChange(Math.min(props.max, Math.max(props.min, v)))
          }}
        />
        {props.unit && <small>{props.unit}</small>}
      </span>
    </label>
  )
}

function Money(props: { label: string; value: number; disabled?: boolean; onChange: (v: number) => void }) {
  return (
    <label className="field field--inline">
      <span>{props.label}</span>
      <span className="input">
        <small>UGX</small>
        <input
          type="text"
          inputMode="numeric"
          value={props.value.toLocaleString("en-US")}
          disabled={props.disabled}
          onChange={(e) => props.onChange(Math.min(Number(e.target.value.replace(/[^\d]/g, "")) || 0, 1_000_000_000))}
        />
      </span>
    </label>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  )
}
