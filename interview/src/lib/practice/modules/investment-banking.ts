import {
  type PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const IB_QUESTIONS: PracticeQuestion[] = [
  {
    id: "ib-valuation",
    title: "Walk through how to value a company",
    track: "investment-banking",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["DCF", "Trading Comps", "Precedent Transactions"],
    companyStyle: "Goldman Sachs / Morgan Stanley / Evercore",
    nonSpoilerPreview:
      "Compare intrinsic and relative valuation methodologies and bridge Enterprise Value to Equity Value.",
    prompt:
      "Walk me through how you would value a mid-cap software company. Compare DCF, Comparable Company Analysis, and Precedent Transactions, explain which typically yields the highest valuation, and walk through the bridge from Enterprise Value to Equity Value per share.",
    interviewerPrompt:
      "Act as an Investment Banking VP running a technical screen. Expect crisp, structured answers: unlevered FCF -> WACC -> Terminal Value (perpetuity growth vs. exit multiple) for DCF; peer selection and EV/EBITDA or EV/Revenue multiples for Comps; control premiums and synergy expectations for Precedents. Drill them on the exact EV-to-Equity bridge (subtracting debt, preferred stock, minority interest; adding cash; and using Treasury Stock Method for diluted shares).",
    reportPrompt:
      "Evaluate the candidate's technical precision on the three core valuation methodologies, their ability to explain why Precedent Transactions usually sit at the top of the football field (control premium/synergies), and their accuracy on the EV-to-Equity Value bridge.",
    followUpProbes: [
      "Walk me through the exact formula for Unlevered Free Cash Flow starting from EBIT.",
      "Why do Precedent Transactions usually produce higher multiples than Public Comps, and when might that NOT be true?",
      "How do you treat in-the-money options and convertible debt when going from Equity Value to implied share price?",
    ],
    hintsAvailable: true,
    hints: [
      "Structure your answer around the three core methodologies (DCF, Public Comps, Precedent Transactions) and their football-field ranking.",
      "Include the exact EV-to-Equity bridge: Equity Value = EV - Debt - Preferred - Minority Interest + Cash.",
      "Note that Precedent Transactions usually command a control premium, though distressed/trough-cycle deals can be an exception.",
    ],
    reportCovers: [
      "DCF & comps methodology",
      "EV to Equity Value bridge",
      "Deal judgment & football field",
    ],
    rubric: [
      "Explains DCF (UFCF, WACC, Terminal Value), Public Comps, and Precedent Transactions accurately",
      "Walks through the Enterprise Value to Equity Value bridge and diluted share count cleanly",
      "Explains why Precedent Transactions typically yield higher multiples (control premium & synergies)",
      "Articulates practical pros/cons and when each methodology is weighted most heavily",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["investment-banking"],
  },
  {
    id: "ib-lbo-rates",
    title: "Impact of rising interest rates on an LBO",
    track: "investment-banking",
    difficulty: "advanced",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["LBO Modeling", "Debt Capacity", "IRR Drivers"],
    companyStyle: "KKR / Blackstone / Lazard",
    nonSpoilerPreview:
      "Analyze how a +300 bps rise in interest rates affects LBO debt capacity, cash sweep, and sponsor IRR.",
    prompt:
      "Suppose benchmark interest rates rise by 300 bps (3.0%). Walk me through every channel by which this impacts a new Leveraged Buyout (LBO): debt capacity, interest coverage, debt paydown, exit multiple, and sponsor IRR. How can a PE sponsor still make the deal work?",
    interviewerPrompt:
      "Act as a Private Equity / Leveraged Finance Associate. Push the candidate to trace both the *direct* cash flow impact (higher interest expense -> lower levered FCF -> slower debt paydown) and the *structural* impact (lenders cap leverage via minimum Interest Coverage / DSCR ratios, forcing a larger sponsor equity check, plus higher WACC compressing exit multiples). Ask for concrete ways sponsors adapt (e.g., seller rollover, earnouts, PIK debt, operational margin expansion).",
    reportPrompt:
      "Assess whether the candidate connected higher rates to reduced debt capacity (coverage ratios), larger upfront equity checks, slower deleveraging, exit multiple compression, and lower IRR, and whether they proposed realistic deal-structuring mitigants.",
    followUpProbes: [
      "If a lender requires a minimum 2.5x EBITDA-to-Interest coverage ratio, what happens to maximum Debt/EBITDA when rates jump from 6% to 9%?",
      "If debt capacity shrinks, how does that change the size of the sponsor's equity check and IRR?",
      "What financing or structuring tools (e.g., PIK toggle, seller notes, hedging) can bridge the valuation gap?",
    ],
    hintsAvailable: true,
    hints: [
      "Trace the three main IRR drivers: entry/exit multiple, deleveraging (cash sweep), and EBITDA growth.",
      "Remember that lenders constrain debt not just by Debt/EBITDA, but by Interest Coverage (EBITDA / Interest).",
      "Higher rates reduce cash flow available for debt paydown and often compress exit multiples via higher market discount rates.",
    ],
    reportCovers: [
      "Debt capacity & coverage ratios",
      "Cash sweep & IRR sensitivity",
      "Sponsor structuring mitigants",
    ],
    rubric: [
      "Explains how higher interest expense reduces levered FCF and slows debt paydown",
      "Quantifies or explains how interest coverage constraints reduce maximum leverage and increase equity check",
      "Addresses exit multiple compression from higher market discount rates/WACC",
      "Proposes practical sponsor mitigants (lower entry price, PIK, seller rollover, operational upside)",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["investment-banking"],
  },
  {
    id: "ib-three-statement",
    title: "Three-statement impact of $100 depreciation",
    track: "investment-banking",
    difficulty: "beginner",
    durationMin: 15,
    supportedModes: ["ai", "peer"],
    skills: ["Accounting", "Three-Statement Linkages", "Cash Flow"],
    companyStyle: "J.P. Morgan / Goldman Sachs / Centerview",
    nonSpoilerPreview:
      "Walk through how a $100 increase in depreciation flows across all three financial statements.",
    prompt:
      "Walk me through what happens to the three financial statements—Income Statement, Cash Flow Statement, and Balance Sheet—if Depreciation increases by $100 this year, assuming a 25% corporate tax rate.",
    interviewerPrompt:
      "Act as an Investment Banking Analyst/Associate conducting a classic technical accounting check. Require exact numbers at every line item: EBIT down $100, taxes down $25, Net Income down $75; Cash Flow from Operations up $25 (Net Income -$75 + D&A add-back +$100); Balance Sheet Cash up $25 and Net PP&E down $100 (Total Assets down $75), balanced by Retained Earnings down $75. Then test edge cases like whether the tax shield still works if the company has negative EBT.",
    reportPrompt:
      "Verify that the candidate got every number and sign right across all three statements with the 25% tax rate (Net Income -$75, Ending Cash +$25, Net PP&E -$100, Total Assets -$75, Retained Earnings -$75) and clearly articulated the intuition behind the non-cash tax shield.",
    followUpProbes: [
      "What if the company is already operating at a pre-tax loss—does the $25 cash tax savings still happen this year?",
      "Now suppose instead that Inventory increases by $100, paid for in cash—how do the three statements change?",
      "Why is Depreciation added back on the Cash Flow Statement if it actually saved the company $25 in cash?",
    ],
    hintsAvailable: true,
    hints: [
      "Start with the Income Statement: Depreciation is a tax-deductible expense, so EBIT drops by $100 and Taxes drop by $25.",
      "On the Cash Flow Statement, start with Net Income (-$75) and add back the non-cash $100 Depreciation.",
      "Always verify the Balance Sheet balances: Assets (-$75) = Liabilities ($0) + Shareholders' Equity (-$75).",
    ],
    reportCovers: [
      "Income Statement tax shield",
      "Cash Flow add-back mechanics",
      "Balance Sheet reconciliation",
    ],
    rubric: [
      "Correctly calculates Income Statement impact (EBIT -$100, Taxes -$25, Net Income -$75)",
      "Correctly calculates Cash Flow from Operations (+$25) via the +$100 non-cash D&A add-back",
      "Reconciles the Balance Sheet cleanly (Cash +$25, Net PP&E -$100, Retained Earnings -$75)",
      "Explains the intuition of the depreciation tax shield and edge cases clearly",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["investment-banking"],
  },
];
