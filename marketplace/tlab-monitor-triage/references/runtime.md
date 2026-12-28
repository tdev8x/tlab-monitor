# Read-only runtime checks

Use the row that best matches the affected scope. Ask for the comparison that could falsify the leading explanation.

- CPU. Compare run queue, CPU time by process, throttling and user latency over the same interval. High load with blocked tasks can reflect storage contention. An average can hide a single saturated core. Verify latency after saturation subsides.
- Memory. Compare available memory, pressure, swap activity and OOM events at the host and at the workload limit. Exit 137 alone cannot prove an OOM. Compare the exit time with cgroup memory events, runtime termination reason and any operator or orchestration events. An old cumulative counter needs a time-aligned delta.
- Storage. Map the failing path to its actual mount. Check available bytes, free inodes, quota, growth rate and retention obligations. Distinguish a full volume from open files still occupying space. Where policy explicitly allows cleanup, identify which preconditions are met and which still require a human. Verify both free space and successful writes. Avoid recommending deletion from a percentage alone.
- Docker. Process state, health check and application readiness answer different questions. Compare health history and restart timestamps with dependency failures and representative traffic. A started container can still fail readiness. Distinguish a failed health command from a failed application using the same endpoint and expected response.
- Proxmox. Keep host collection, guest state, guest-agent availability and service readiness separate. Compare last known guest state with independent application traffic. For concurrent failures across guests, check common storage, network and cluster status. Escalate uncertainty about quorum or storage integrity to the cluster owner before any state change.
- Downstream dependency. Compare latency and error onset across caller and dependency. A quiet CPU does not rule out I/O waits, lock contention or a network path issue. Avoid turning correlation into a causal chain.

If the incident is outside these patterns, use explicitly supplied observations, identify missing scope and resist guessing a platform-specific fix.

## When a healthy guest still looks down

1. **Verify identity first.** If two clients see different applications at one address, pause credential use and changes against that address. Ask for a sanitized comparison of the configured guest interface, recent neighbor entries on the same network segment and the service observed inside the guest. Conflicting mappings suggest address reuse. Check for a virtual IP, proxy ARP, stale entries or a recent failover before concluding there is a collision. A routed client can see only its gateway's hardware address.
2. **Locate the boundary.** Compare the expected application response on guest loopback, its assigned interface and the affected client path. Loopback alone can hide a binding or firewall problem. An unexpected application with a successful HTTP status is still an identity failure. Ask the network owner to confirm the intended allocation and consistent responses before resuming authenticated access.
3. **Reconstruct the boot.** Order the power event, first exporter scrape, first successful request, any subsequent errors and the last observation. A slow boot may explain early failures. A failure after first success interrupts the healthy window. If only the exporter recovers, keep service impact open until representative requests are measured.
4. **Check the measurement clock.** Distinguish sample time, rule evaluation, ingestion and notification receipt. Compare raw observations and recording-rule cadence. Delayed data can justify a fresh read while an uncertain action outcome requires reconciliation before any repeat.
