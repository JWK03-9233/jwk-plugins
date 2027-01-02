# Timers, transcripts, and long runs on Antigravity

- **Re-invoke on a timer** (`ScheduleWakeup`, the `loop` skill): `schedule` with `Prompt` and either `DurationSeconds` (once) or `CronExpression` (recurring). Whether the prompt returns to this session after the turn ends is unproven, so count the session as unable to wake itself.
- **Transcripts** (`${CLAUDE_CONFIG_DIR:-$HOME/.claude}/projects/`): `~/.gemini/antigravity-cli/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`. The app and IDE use `antigravity` or `antigravity-ide` in place of `antigravity-cli`. Do not read Claude Code's projects directory.
- **Autopilot program store** (`~/.claude/orchestrate/<slug>/`): `pstack/orchestrate/<slug>/` under the Git common directory that [Resume storage](resume-storage.md) uses, for both the objective and the decision trail. Linked worktrees then share it. Give an owner started with `Workspace: "branch"` the store's absolute path.
- **Scripts in `poteto-mode/scripts/`**: run them through `run_command`. `watch-pr/watch-pr` needs Bun and `gh`. `worktree-audit.mjs` needs Node.js, looks up PRs with `gh`, and does not read Antigravity transcripts.
