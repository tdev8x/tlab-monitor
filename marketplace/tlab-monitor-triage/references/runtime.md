# Read-only runtime checks

Use the row that best matches the affected scope. Ask for the comparison that could falsify the leading explanation.

- CPU. Compare run queue, CPU time by process, throttling and user latency over the same interval. High load with blocked tasks can reflect storage contention. An average can hide a single saturated core. Verify latency after saturation subsides.
- Memory. Compare available memory, pressure, swap activity and OOM events at the host and at the workload limit. Exit 137 alone cannot prove an OOM. Compare the exit time with cgroup memory events, runtime termination reason and any operator or orchestration events. An old cumulative counter needs a time-aligned delta.
- Storage. Map the failing path to its actual mount. Check available bytes, free inodes, quota, growth rate and retention obligations. Distinguish a full volume from open files still occupying space. Where policy explicitly allows cleanup, identify which preconditions are met and which still require a human. Verify both free space and successful writes. Avoid recommending deletion from a percentage alone.
- Docker. Process state, health check and application readiness answer different questions. Compare health history and restart timestamps with dependency failures and representative traffic. A started container can still fail readiness. Distinguish a failed health command from a failed application using the same endpoint and expected response.
- Proxmox. Keep host collection, guest state, guest-agent availability and service readiness separate. Compare last known guest state with independent application traffic. For concurrent failures across guests, check common storage, network and cluster status. Escalate uncertainty about quorum or storage integrity to the cluster owner before any state change.
- Downstream dependency. Compare latency and error onset across caller and dependency. A quiet CPU does not rule out I/O waits, lock contention or a network path issue. Avoid turning correlation into a causal chain.

If the incident is outside these patterns, use explicitly supplied observations, identify missing scope and resist guessing a platform-specific fix.
