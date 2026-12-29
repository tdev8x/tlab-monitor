# Request-based SLO review

Use this when the operator supplies request counts, a burn-rate alert, or a question about error budget. Use their actual objective, eligible events, exclusions, comparator and windows. The embedded examples are illustrative.

## Calculate only what the evidence supports

- Check numerator and denominator refer to the same service, route, population and ending time. Use interval increases corrected for counter resets. Combine non-overlapping regions by summing bad events and eligible events separately. Never average percentages across unequal traffic. Exclude overlaps and unknown populations.
- For a success objective S expressed as a fraction, the allowed error fraction is 1 − S. A window with B bad events among N eligible events burns at (B / N) / (1 − S). Show the counts, rate and multiple for each window. Compare before rounding. For latency SLOs use counts exceeding the objective. A percentile alone cannot provide those counts.
- If N is zero, data is missing, labels conflict, B exceeds N, or the allowed fraction is zero, withhold the affected ratio and ask for the missing evidence. A handful of requests can move burn sharply. Report the count and impact even when the ratio is unstable. Never count gaps as successful requests.
- With a paired rule, evaluate each window separately and apply the configured AND or OR literally. Check that both windows end at the same instant. Do not sum nested windows. A cleared short window can coexist with a badly depleted budget or continuing impact elsewhere. Report the rule condition separately from delivery and incident status.
- A burn multiple alone cannot establish how much budget remains. For a completed period with known total eligible events, divide observed bad events by allowed bad events in that period to calculate the share consumed. For an ongoing period, label estimates as projections and state the traffic assumption. Avoid an exhaustion date without remaining budget and a defensible forecast.

## Worked handoff

A 99.9% objective permits 0.1% errors. A paired rule requires both 1 hour and 5 minutes strictly above 14.4×. In the hour there are 320 errors in 20,000 requests. In the last five minutes there are 4 errors in 2,000. The hourly burn is 16× and the short burn is 2×. The pair does not currently satisfy the rule. Do not add four more errors to the hourly count. Check whether the failures concentrate in a customer segment, whether the short interval is complete and whether representative transactions have recovered throughout the agreed window.

## Handoff across updates

For each affected service, carry forward the last confirmed observation, what changed and what would reverse the current decision. Keep ingestion time separate from sample time. If the only new evidence is that a page stopped arriving, retain the last known service state and flag the observation gap. Rank demonstrated impact first. Include a receiving role and the next measurement needed. Omit raw identifiers, commercial data and credentials.
