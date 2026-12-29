# Walk through a shift

This exercise uses synthetic data. It needs Node.js 22.9 or later and the complete repository or self-hosted archive. It leaves the live controller and infrastructure untouched.

## Reproduce the expected results

From the project root run `node tools/check-community.mjs`. The check uses the same grouping, evidence and burn functions as the UI. It reads only the included examples. It does not load your environment or test live connectivity.

## Try the decisions yourself

1. Run `node desk/server.mjs` in a fresh environment with AI off. Open [Incident Desk](http://127.0.0.1:4788). Use the default English interface or choose VI.
2. Select **Import Alertmanager JSON** and open [shift.json](../examples/shift.json). The four records represent three groups. Entries 1 and 3 repeat one cycle. Entry 4 resolved an earlier cycle with the same fingerprint. The newer firing remains open.
3. In group 1 set **Recent original signal** to **Missing fresh samples**. In group 2 set **User transactions** to **Widespread failures**. Impact moves group 2 to the top. The notifications alone did not establish this.
4. Select **Save checkpoint** twice. Only the first click records a change. Checkpoint times reflect data entry, even if the underlying readings are older.
5. Under **SLO burn rate** choose **Try sample counts**. At a 99.9% objective the allowed failure fraction is 0.001. Over the hour, 320 / 20,000 divided by 0.001 gives 16×. Over five minutes, 4 / 2,000 divided by 0.001 gives 2×. Only one exceeds 14.4×. Escalate the observed impact regardless of the paging rule.
6. Choose **Export shift handoff** before reloading. Verify that group 2 leads the report. Ask the service owner for fresh transaction outcomes and coverage over the team's agreed recovery window. Keep the report private. Close the server with Ctrl+C.

## Before connecting real systems

Use [the local preview](../README.md#local-preview) to test six authenticated webhooks in simulation. Read the [recovery contract](triage.md#recovery-contract) before considering live operation. The Desk cannot approve actions. The controller requires separate configuration and credentials.
