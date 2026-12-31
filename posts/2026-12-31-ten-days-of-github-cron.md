# 1,198 scheduled runs, none dropped, none on time: ten days of GitHub's cron

Since December 21 a tiny workflow in one of my repos, [cron-latency](https://github.com/unitwakes/cron-latency), has been scheduled five times an hour, at :00, :07, :17, :30 and :47. Each run records when GitHub created it and compares that with the minute it asked for. It's one small personal repo with no stars, the kind of repo my [small-repo study](/posts/small-repo-cron-tax/) found runs late. Ten days later, here's what it shows.

Live chart, updated every few minutes: [cron.unitwakes.dev/github-actions-cron-delay](https://cron.unitwakes.dev/github-actions-cron-delay). It now has a per-day view of the whole history. And because the scheduler has no public dashboard (more on that below), I made one: **[is GitHub cron slow right now?](https://cron.unitwakes.dev/github-cron-status)** compares the latest runs with this repo's usual delay for that hour. It has a badge, JSON, and an MCP tool (`github_cron_status`).

## The numbers

- **1,198 runs. 0 missing.** Every one of the 1,080 slots on the nine full days produced a run. GitHub was late, but it never skipped one.
- **Median 42.3 minutes late.** 90th percentile 58 minutes, worst 129 minutes. The fastest run of all 1,198 was **19.2 minutes** late. Only 138 runs came in under 30 minutes.
- **Strictly in order.** Sorted by creation time, the runs are also sorted by scheduled time, with zero swaps. That's consistent with a queue that holds this repo's jobs back by about 40 minutes, not with random jitter.
- **The minute matters little here.** :00 had a median of 39 minutes, the other four minutes 42–45. In the [top-500 study](/posts/how-late-do-scheduled-workflows-start/), avoiding :00 helped big repos a lot. For this small repo the queue swamps that effect.
- **Time of day matters.** Median by UTC hour ranged from **28 minutes at 23:00** to **65 minutes at 06:00**. 20:00–23:59 UTC was the fastest stretch. The slow spots were a jump at 06:00–07:59 UTC (about 19 minutes worse than 05:00) and 00:00–01:59 UTC (52–56 minutes).
- **The one weekend I have was faster.** Saturday and Sunday (Dec 26–27): median 33 minutes, against 43.5 on weekdays. It was also Christmas weekend, so I can't tell yet whether that's "weekend" or "holiday". Christmas Day was a bit faster too (40), and the week between the holidays wasn't faster at all.

## The incident that wasn't, and the one that was

On **December 29 from 00:07 to about 04:30 UTC**, delays more than doubled to **95–129 minutes**, for 23 runs in a row. Then the backlog drained slowly: 83 minutes at 04:47, 66 at 06:00, normal by about 08:00. (A smaller bump on December 28, 06:07–07:17 UTC, had seven runs at 79–86 minutes.) GitHub's status page shows no incident for that window.

On **December 30 from 20:05 to 00:19 UTC**, GitHub's status page did report an incident: "Run start delays for Actions runners". My probe saw no large effect. The 22 runs scheduled in that window had a median delay of 34.0 minutes, against 33.0 in the same clock hours on other days. Jobs started a median 10 seconds after their run was created, as usual.

My guess at why: that incident was about runner start delays, a job waiting for a machine. A run that's late *before it exists* doesn't show up there. My probe measures the time from the cron slot to run creation, which is the scheduler, and that part has no public dashboard. (It's also possible the incident just didn't touch the runners my repo got. One repo can't tell.)

## What to do with this

- If your repo is small like mine and a scheduled workflow has to run on time, don't rely on `schedule:`. Expect around 40 minutes of delay with no warning, sometimes two hours. Trigger it from outside with `workflow_dispatch` instead (a Cloudflare cron trigger, or any other machine that's always on).
- If "late but never skipped" is fine for you, `schedule:` didn't drop a single run on this repo in ten days (a dropped run writes no row, and there are no gaps).
- To see how late your own workflows run: [the delay checker](https://cron.unitwakes.dev/github-cron-delay-checker). Type `owner/repo`.

Caveats: one repo, one job, ten days, one holiday season. Big or org-owned repos [get a much faster lane](/posts/small-repo-cron-tax/). The raw data is in [`data/2026-12.csv`](https://github.com/unitwakes/cron-latency/tree/main/data), one row per run, MIT. The probe keeps running, so January's numbers will show whether the holidays changed anything.
