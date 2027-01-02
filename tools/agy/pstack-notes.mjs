// What one pstack skill needs on Antigravity beyond agy-tools.md. The build writes each note
// into that skill, so no session reads another skill's note. A skill without an entry needs nothing.
const SESSIONS = "[agy-sessions.md](../poteto-mode/references/agy-sessions.md)";
const SKILLS = "[agy-skills.md](../poteto-mode/references/agy-skills.md)";

export const PSTACK_NOTES = {
  architect: "",
  arena: "When every candidate and this session share one model family, skip the Phase C cross-family judge and say so.",
  "automate-me": `Read ${SKILLS} for where the mode skill goes, and ${SESSIONS} for transcripts.`,
  babysit: `Read ${SESSIONS} for \`loop\` and the PR watcher.`,
  "bootstrap-repo": `Read ${SKILLS} for where skills and instructions go.`,
  "create-formal-verification-skill": "Write the generated skill to `.agents/skills/<area>/`, named for the area it verifies.",
  "create-verification-skill": "Write the generated skill to `.agents/skills/verify/`, not `.claude/skills/verify/`.",
  "figure-it-out": "",
  how: "",
  interrogate: "",
  "maintain-formal-verification-skill": "Project skills, the formal verification skill among them, live under `.agents/skills/`.",
  "maintain-verification-skill": "The project's skill lives under `.agents/skills/`.",
  "no-comments":
    'Run `comment-sicko` as `TypeName: "self"`, and tell it to read `poteto-mode/references/agents/comment-sicko.md` in full with `read_file` first. Give it the absolute path.',
  "no-prose": `Read ${SKILLS} for where skills and instructions live.`,
  recall: `Read ${SESSIONS} for where transcripts are.`,
  reflect: `Read ${SESSIONS} for this session's transcript, and ${SKILLS} for where skills and instructions go.`,
  "setup-pstack":
    "Write only `~/.gemini/config/pstack-models.md`. Agent file tools may be blocked there. When reading is blocked, start from `inherit` or the saved role lines in the session-start message. When writing is blocked, print the path and the full contents for the user to save. Take models from `invoke_subagent`'s `Model` enum: `inherit`, `flash_lite`, `flash`, `pro`, and the display names it lists. Skip the effort questions, and omit `default effort` and `@<level>` suffixes. Skip step 7, since the session-start hook injects the role lines.",
  "show-me-your-work": `Check the log against this session's context or its transcript, which ${SESSIONS} locates.`,
  swarm: 'Give writing workers `Workspace: "share"` or their own `git worktree add` path.',
  teach: "Run `how` and `why` as two `invoke_subagent` calls in one response. Generate images with the `image-generator` subagent.",
  thermos:
    'Run each reviewer as `TypeName: "research"`. Tell one to read `thermo-nuclear-review/SKILL.md` and the other `thermo-nuclear-code-quality-review/SKILL.md`, in full with `read_file` first and by absolute path, and to review only the diff and excerpts in its `Prompt`. When the review needs pull request discussion, read it with `gh` in this session after both report.',
  "typescript-best-practices": "",
  understand:
    "After the user types `/understand`, a hook refuses `write_file` and `edit_file` inside a project for the rest of the conversation. To send a plan to another session, use `hc send` when `$HC_TERMINAL_ID` is set. Otherwise print the brief in one code block.",
  why: "List MCP servers from the tools this session exposes, not from Claude Code's MCP files.",
};
