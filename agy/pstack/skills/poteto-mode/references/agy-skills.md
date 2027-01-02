# Skills and instructions files on Antigravity

- **Project skills** live in `.agents/skills/`. Write new ones there instead of `.claude/skills/`, which loads only when registered.
- **Personal skills** live in `~/.gemini/config/skills/`.
- **Skill authoring guidance** (`plugin-dev:skill-development`): read the built-in `agy-customizations` skill (`docs/skills.md`). Use `name` and `description` frontmatter, and keep each `SKILL.md` under 24,000 bytes, because a preloaded body is cut there.
- **Instructions file** (`CLAUDE.md`): `AGENTS.md` or `GEMINI.md` in the workspace, or `~/.gemini/config/AGENTS.md` for every project.
