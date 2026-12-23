# limits-status

A Claude Code mod that shows rate-limit usage above the prompt: a bar for the 5-hour and 7-day windows, the share of each window already elapsed, whether you are ahead of pace, and the time left until reset. Labels are in Russian.

In the desktop app the bars are drawn as colored blocks; in the terminal, as `█` and `░` characters.

## Install

At the prompt of a terminal session:

```
/plugin install limits-status --marketplace YuraFilionchik/claude-limits-status
```

From a shell:

```
claude plugin install limits-status --marketplace YuraFilionchik/claude-limits-status
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `YuraFilionchik/claude-limits-status`, then Add plugin.
