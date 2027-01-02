# Antigravity tool mapping for pstack

Resolve the Claude Code tools, agents, and models a pstack skill names with this page. Open another file only when its line applies:

- Waiting on a timer, reading past transcripts, an Autopilot program, or the `poteto-mode/scripts/` tools: [agy-sessions.md](agy-sessions.md).
- Writing a skill or an instructions file, or finding a project's own skills: [agy-skills.md](agy-skills.md).

## Tools

| Claude action | Antigravity |
|---|---|
| Read, create, edit a file | `read_file`, `write_file`, `edit_file` |
| Run a shell command | `run_command`. `manage_task` inspects, feeds, or kills a background one. |
| Search contents, find files | `rg`, `rg --files` through `run_command` |
| Search the web, fetch a URL | `search_web`, or `curl` through `run_command` |
| Use a skill (`Skill`, `/name`) | `read_file` on its path in `<skills>`, in full |
| `AskUserQuestion` | `ask_question` with `questions` (`question`, `options`, `is_multi_select`) |
| `TaskCreate`, `TaskUpdate`, `TodoWrite` | `update_steps` with the whole `steps` list: `title` (2 to 6 words) and `status` (`pending`, `in_progress`, `done`, `skipped`, `failed`), at most 12 steps. Also keep the `todo.md` checklist poteto-mode describes, with the playbook steps verbatim. |
| MCP tool `mcp__<server>__<tool>` | The tool as this session's tool list declares it |
| The `run` skill | Run the app through `run_command` and observe its real output. For a UI, use the project's verification skill or browser tools. |

## Subagents

| Claude action | Antigravity |
|---|---|
| `Agent` or `Task` | `invoke_subagent` with `TypeName`, `Role`, `Prompt`, `Model`, `Workspace`. Several calls in one response run in parallel, always in the background. |
| Wait for a result | End the turn. The session resumes when a subagent reports. |
| `SendMessage` | `send_message` with `Recipient` (the `conversationId`) and `Message` |
| List or stop | `manage_subagents` with `Action` (`list`, `kill`, `kill_all`) and `ConversationIds` |
| `isolation: "worktree"` | `Workspace: "share"`, or a `git worktree add` path named in `Prompt`. `"branch"` can make a clone with its own Git directory. |

Choose `TypeName` by what the agent does:

- `self` when it writes files, runs commands that change anything, or needs the network from the shell.
- `research` for other read-only work and always for `readonly: true`. It has no file-writing tool and may have no network. Tell it to run only read-only commands, and put anything `gh` or `curl` must fetch in its `Prompt`.

Never pass a pstack agent name such as `poteto-agent` or `comment-sicko` as `TypeName`. They don't exist here. Tell a `poteto-mode` delegate to read `poteto-mode/SKILL.md` in full with `read_file` first, and give it the absolute path. The rest of poteto-mode's subagent policy applies unchanged.

## Models

Claude model names (`opus`, `sonnet`, `haiku`, `fable`) and effort levels don't apply here.

- Omit `Model` by default. The subagent then runs on this session's model.
- Pass a `Model` only when the user names one or the session-start message lists a saved pstack choice for the role. Omit it for a saved `inherit`, `inherit-parent`, or `auto`. When `invoke_subagent`'s `Model` enum lacks the saved value, omit it and tell the user.
- Saved choices can also be pasted in `AGENTS.md` or `GEMINI.md`. Don't open `~/.gemini/config/pstack-models.md` yourself, and don't run `setup-pstack` because no choice is saved.
- Never mix `pro`, `flash`, and `flash_lite` to simulate a diverse panel. When a panel runs on one model or one family, say that model diversity was not established.
