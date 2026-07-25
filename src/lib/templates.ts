export interface Template {
  id: string;
  name: string;
  category: "business" | "technical";
  description: string;
  markdown: string;
}

const REPORT = `---
title: Quarterly Business Review
subtitle: Q3 FY26
author: Priya Raman
date: 2026-07-25
mdstudio:
  cover:
    enabled: true
  footer:
    left: "{title}"
    right: "Page {page} of {pages}"
---

# Summary

Revenue grew 24% quarter over quarter, driven by expansion in the mid-market
segment. Gross margin held steady at 71% despite higher infrastructure spend.

[[toc]]

## Revenue

\`\`\`chart
type: bar
title: Revenue by quarter (£k)
data:
  Q4 FY25: 412
  Q1 FY26: 468
  Q2 FY26: 501
  Q3 FY26: 622
options:
  showValues: true
\`\`\`

Three deals closed above £50k, the first time we have had more than one in a
single quarter.

## Segment detail

| Segment | Revenue | QoQ | Customers |
|---|---:|---:|---:|
| Self-serve | £96k | +4% | 1,204 |
| Mid-market | £341k | +38% | 187 |
| Enterprise | £185k | +19% | 22 |

> Mid-market is now the largest segment by revenue. The next hire should be a
> second solutions engineer to keep pace with it.

\\pagebreak

## Costs

\`\`\`chart
type: line
labels: [Apr, May, Jun]
series:
  - name: Infrastructure
    data: [38, 41, 52]
  - name: Payroll
    data: [180, 180, 194]
options:
  yLabel: £k
  smooth: true
\`\`\`

## Actions

- [x] Close FY26 hiring plan
- [ ] Renegotiate cloud commitment before October
- [ ] Publish the updated pricing page
`;

const PROPOSAL = `---
title: Project Proposal
subtitle: Website replatform
author: Studio North
date: 2026-07-25
mdstudio:
  cover:
    enabled: true
    align: center
---

# Objective

Replace the current site with a faster, easier-to-edit platform, without losing
search rankings or the existing visual identity.

## Scope

| Phase | Deliverable | Duration |
|---|---|---|
| Discovery | Content audit, sitemap | 2 weeks |
| Design | Page templates, design system | 3 weeks |
| Build | Implementation, migration | 5 weeks |
| Launch | Redirects, monitoring, handover | 1 week |

## Investment

\`\`\`chart
type: pie
title: Budget allocation
data:
  Design: 32
  Build: 46
  Content migration: 14
  Contingency: 8
options:
  donut: true
  showValues: true
\`\`\`

Total: **£48,000**, invoiced monthly across the eleven-week engagement.

## Assumptions

1. Content is supplied in its final form by the end of discovery.
2. One round of consolidated feedback per design milestone.
3. Hosting and domain remain under your account.

## Acceptance

Signature: ________________________  Date: ____________
`;

const INVOICE = `---
title: Invoice 2026-041
author: Studio North Ltd
date: 2026-07-25
mdstudio:
  page:
    margin:
      top: 22
      right: 20
      bottom: 22
      left: 20
  footer:
    enabled: true
    left: "Studio North Ltd · VAT GB 123 4567 89"
    right: "Page {page} of {pages}"
---

# Invoice

**Invoice number** 2026-041
**Issued** 25 July 2026
**Due** 24 August 2026

**Bill to**
Northgate Software Ltd
14 Bridge Street, Manchester M1 2XY

| Description | Qty | Rate | Amount |
|---|---:|---:|---:|
| Design system audit | 1 | £2,400.00 | £2,400.00 |
| Component library build | 12 | £640.00 | £7,680.00 |
| Documentation | 1 | £1,100.00 | £1,100.00 |
| | | **Subtotal** | **£11,180.00** |
| | | VAT 20% | £2,236.00 |
| | | **Total due** | **£13,416.00** |

## Payment

Bank transfer to Studio North Ltd, sort code 00-00-00, account 12345678.
Please quote the invoice number as the payment reference.

Late payments are subject to interest at 8% above the Bank of England base rate
under the Late Payment of Commercial Debts (Interest) Act 1998.
`;

const RESUME = `---
title: Alex Mercer
subtitle: Product Designer
mdstudio:
  type:
    preset: modern
    bodyFont: Inter
    headingFont: Inter
  page:
    margin:
      top: 16
      right: 18
      bottom: 16
      left: 18
  footer:
    enabled: false
---

# Alex Mercer

Product Designer · Bristol, UK
alex@example.com · alexmercer.design

## Experience

### Senior Product Designer — Northwind
*2023 – present*

- Led the redesign of the onboarding flow; activation up 31%.
- Built and maintain the design system used by four product teams.
- Mentor two junior designers.

### Product Designer — Halyard
*2020 – 2023*

- Owned the billing and subscription surfaces end to end.
- Introduced the research practice: 40+ moderated sessions a year.

## Skills

| Area | Tools |
|---|---|
| Design | Figma, Rive |
| Prototyping | HTML/CSS, Framer |
| Research | Dovetail, Maze |

## Education

**BA Graphic Design**, University of the West of England, 2016–2019
`;

const MEETING_NOTES = `---
title: Weekly Product Sync
date: 2026-07-25
author: Notes by Sam
mdstudio:
  header:
    enabled: true
    right: "{date}"
  footer:
    right: "{page}/{pages}"
---

# Weekly Product Sync

**Attending** Priya, Sam, Dan, Ola
**Apologies** Marta

## Decisions

1. Ship the new editor behind a flag on Thursday.
2. Hold the pricing change until after the conference.
3. Dan owns the migration runbook.

## Discussion

### Editor rollout

Performance on long documents is the remaining risk. Ola will run the 500-page
fixture before Thursday and report back in this channel.

> If the fixture takes longer than two seconds to paginate, we delay a week.
> — Priya

### Support load

\`\`\`chart
type: area
title: Weekly tickets
labels: [W26, W27, W28, W29]
series:
  - name: Tickets
    data: [61, 74, 58, 44]
options:
  height: 220
  showLegend: false
\`\`\`

## Actions

- [ ] Ola — run the 500-page pagination fixture
- [ ] Dan — draft the migration runbook
- [ ] Sam — update the changelog entry
`;

const SPEC = `---
title: Design Doc — Offline Sync
author: Engineering
date: 2026-07-25
mdstudio:
  type:
    preset: technical
    bodyFont: IBM Plex Sans
    headingFont: IBM Plex Sans
---

# Design Doc — Offline Sync

**Status** Draft · **Reviewers** @dan @ola

[[toc]]

## Problem

Documents are stored locally, but a user with the app open in two tabs can lose
writes: the last tab to flush wins, silently.

## Proposal

Serialize writes through a single leader tab elected with the Web Locks API.

\`\`\`mermaid
sequenceDiagram
    participant A as Tab A
    participant L as Lock
    participant D as IndexedDB
    A->>L: request("mds-writer")
    L-->>A: granted
    A->>D: put(doc)
    D-->>A: ok
\`\`\`

## Data model

\`\`\`ts
interface StoredDoc {
  id: string;
  markdown: string;
  updatedAt: number;
  revision: number; // monotonic, bumped by the leader
}
\`\`\`

## Alternatives considered

| Option | Verdict |
|---|---|
| BroadcastChannel diffing | Rejected — merge conflicts still possible |
| Last-write-wins with timestamps | Rejected — clock skew across tabs |
| Web Locks leader | **Chosen** — simple, supported everywhere we ship |

## Rollout

1. Land behind \`sync.leader\` flag.
2. Enable for internal builds for one week.
3. Enable by default; keep the flag for one release.
`;

const README = `---
title: mds-cli
mdstudio:
  type:
    preset: technical
  footer:
    left: "mds-cli"
    right: "{page}"
---

# mds-cli

Render Markdown to print-ready PDF from the command line.

## Install

\`\`\`bash
npm install -g mds-cli
\`\`\`

## Usage

\`\`\`bash
mdv render report.md --out report.pdf --size A4
\`\`\`

### Options

| Flag | Default | Description |
|---|---|---|
| \`--out\` | \`<input>.pdf\` | Output path |
| \`--size\` | \`Letter\` | \`Letter\`, \`A4\` or \`Legal\` |
| \`--landscape\` | \`false\` | Rotate the page |
| \`--watch\` | \`false\` | Re-render on change |

## Frontmatter

Styling travels with the document:

\`\`\`yaml
---
title: Quarterly Report
mdstudio:
  page:
    size: A4
  type:
    accent: "#0f766e"
---
\`\`\`

## Licence

MIT
`;

const RUNBOOK = `---
title: Runbook — Database Failover
author: Platform Team
date: 2026-07-25
mdstudio:
  type:
    preset: technical
  header:
    enabled: true
    left: "Runbook"
    right: "Database Failover"
  breaks:
    keepTables: true
---

# Runbook — Database Failover

**Severity** SEV-1 · **Owner** Platform · **Last drilled** 2026-06-14

## Detect

Alert \`db.primary.unreachable\` fires for more than 60 seconds.

\`\`\`bash
kubectl -n data get pods -l role=primary
psql -h primary.internal -c 'select 1' --connect-timeout 5
\`\`\`

## Decide

| Signal | Action |
|---|---|
| Primary responds, replica lag < 5s | Wait, page on-call DBA |
| Primary unreachable > 2 min | Fail over |
| Replica lag > 60s | Fail over, expect data loss window |

## Act

1. Freeze writes: \`make writes-freeze\`
2. Promote the replica: \`make promote REPLICA=db-2\`
3. Update the connection secret and restart the API deployment.
4. Unfreeze writes and confirm error rate returns to baseline.

\\pagebreak

## Verify

- [ ] Error rate below 0.1% for 10 minutes
- [ ] Replication re-established to a new standby
- [ ] Backups running against the new primary

## Communicate

Post in \`#incident\` on promotion and again on all-clear. Draft the customer
note within two hours; publish within twenty-four.
`;

const CHANGELOG = `---
title: Changelog
mdstudio:
  type:
    preset: technical
  footer:
    left: "Changelog"
    right: "{page}/{pages}"
---

# Changelog

All notable changes to this project. Format follows [Keep a Changelog].

## [2.4.0] — 2026-07-25

### Added
- Chart blocks now support stacked bars and area fills.
- \`--watch\` re-renders on save.

### Changed
- Table headers repeat across page breaks by default.

### Fixed
- Footnote backlinks no longer break across pages.

## [2.3.1] — 2026-06-30

### Fixed
- Crash when frontmatter contained a tab character.
- KaTeX display math clipped at the bottom of a page.

## [2.3.0] — 2026-06-12

### Added
- Cover page block.
- Logo upload for headers and footers.

[Keep a Changelog]: https://keepachangelog.com
`;

const ARCHITECTURE = `---
title: Architecture Overview
author: Platform Team
date: 2026-07-25
mdstudio:
  type:
    preset: report
  cover:
    enabled: true
---

# Architecture Overview

[[toc]]

## System context

\`\`\`mermaid
flowchart LR
    U[Browser] --> E[Edge / CDN]
    E --> A[API]
    A --> Q[(Queue)]
    A --> D[(Postgres)]
    Q --> W[Workers]
    W --> D
\`\`\`

## Service budget

\`\`\`chart
type: bar
title: p95 latency by service (ms)
labels: [auth, docs, search, billing]
series:
  - name: Current
    data: [42, 88, 210, 61]
  - name: Budget
    data: [50, 100, 150, 80]
\`\`\`

Search is over budget. The index rebuild scheduled for August should bring it
back under 150 ms.

## Failure modes

| Component | Failure | Blast radius | Mitigation |
|---|---|---|---|
| Edge | Region outage | All traffic | Multi-region anycast |
| API | Deploy regression | All writes | Canary + auto-rollback |
| Queue | Backlog | Delayed jobs | Autoscale on depth |
| Postgres | Primary loss | All writes | Documented failover |

## Capacity

Peak sustained load is 1,400 req/s against a provisioned ceiling of 3,000 req/s.
Headroom is reviewed quarterly.

$$
\\text{headroom} = 1 - \\frac{1400}{3000} \\approx 53\\%
$$
`;

export const TEMPLATES: Template[] = [
  {
    id: "report",
    name: "Business report",
    category: "business",
    description: "Cover page, table of contents, charts and a data table.",
    markdown: REPORT,
  },
  {
    id: "proposal",
    name: "Project proposal",
    category: "business",
    description: "Scope, budget breakdown and a signature block.",
    markdown: PROPOSAL,
  },
  {
    id: "invoice",
    name: "Invoice",
    category: "business",
    description: "Line items, totals and payment terms on one page.",
    markdown: INVOICE,
  },
  {
    id: "resume",
    name: "Résumé",
    category: "business",
    description: "Single-column, tight margins, no running footer.",
    markdown: RESUME,
  },
  {
    id: "meeting-notes",
    name: "Meeting notes",
    category: "business",
    description: "Decisions, discussion and a task list.",
    markdown: MEETING_NOTES,
  },
  {
    id: "design-doc",
    name: "Design doc",
    category: "technical",
    description: "Problem, proposal, sequence diagram and alternatives.",
    markdown: SPEC,
  },
  {
    id: "readme",
    name: "README",
    category: "technical",
    description: "Install, usage and an options table.",
    markdown: README,
  },
  {
    id: "runbook",
    name: "Runbook",
    category: "technical",
    description: "Detect, decide, act — with keep-together tables.",
    markdown: RUNBOOK,
  },
  {
    id: "changelog",
    name: "Changelog",
    category: "technical",
    description: "Keep a Changelog format, ready to print.",
    markdown: CHANGELOG,
  },
  {
    id: "architecture",
    name: "Architecture overview",
    category: "technical",
    description: "Mermaid diagram, latency chart and failure-mode table.",
    markdown: ARCHITECTURE,
  },
];

export const WELCOME_DOC = `---
title: Welcome to mdstudio
subtitle: Markdown in, documents out
author: You
date: 2026-07-25
---

# Welcome

This is a live document. Type on the left, and the page on the right is exactly
what the PDF will be — same engine, same pixels.

## What you can do

- **Style it** without CSS. Open **Theme** to change fonts, sizes and colours.
- **Lay it out.** Page size, margins and orientation live in **Layout**.
- **Brand it.** Add a logo, header, footer and page numbers in **Header/Footer**.
- **Export it.** One click for PDF, or take the raw \`.md\` with you.

Everything stays in your browser. Nothing is uploaded.

## Charts are editable

Click the chart below and edit it in a panel — the Markdown updates as you go.

\`\`\`chart
type: bar
title: Quarterly Revenue
data:
  Q1: 120
  Q2: 145
  Q3: 180
  Q4: 210
\`\`\`

## Everything else you would expect

Tables, footnotes[^1], task lists, math, and syntax-highlighted code.

| Feature | Supported |
|---|---|
| GFM tables | Yes |
| Footnotes | Yes |
| Mermaid | Yes |
| Math | Yes |

\`\`\`ts
export function greet(name: string) {
  return \`Hello, \${name}\`;
}
\`\`\`

Inline math like $e^{i\\pi} + 1 = 0$ works, and so does display math:

$$
\\int_0^1 x^2 \\, dx = \\frac{1}{3}
$$

- [x] Write something
- [ ] Export it as a PDF

[^1]: Footnotes collect at the end of the document.
`;
