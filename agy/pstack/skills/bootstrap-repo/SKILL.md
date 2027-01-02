---
name: bootstrap-repo
description: "Set up a repository so pstack runs follow its rules: the decisions a person keeps, gate commands, how work lands (PR and CI, or local), a committed project playbook, a handoff document and a decision log. Audits what exists first and fills only the gaps. Use for /bootstrap-repo, 'set this repo up for pstack', a new project folder, or when poteto-mode finds a repository with no instructions."
---

# Bootstrap repo

On Antigravity, read the [platform mapping](../poteto-mode/references/agy-tools.md) before following this skill, unless you already have. Read [agy-skills.md](../poteto-mode/references/agy-skills.md) for where skills and instructions go.

pstack's defaults assume a repository with PRs, remote CI, and no rules of its own. Its subagents follow `poteto-mode/worker.md`, which defers to the repository's instructions only where they exist. This skill writes those instructions, so every run and every subagent works to the repository's bar instead of pstack's defaults.

Work in the repository root (`git rev-parse --show-toplevel`). The templates are in English. Write the files in the language the repository's existing instructions use, translating the templates when it is another language.

## 1. Audit what exists

Read before writing. Record each finding as present, missing, or in conflict, with its file and line.

- Instructions: `CLAUDE.md`, `.claude/CLAUDE.md`, `AGENTS.md`. Look for decisions a person keeps, gate commands, how work lands, a handoff document, and a decision log.
- Project playbooks: `.agents/playbooks/*.md`. Run `node <plugin>/skills/poteto-mode/scripts/check-playbooks.mjs` when any exist.
- `.gitignore`: whether `.agents/` is ignored whole (then playbooks cannot be committed), and whether `.claude/worktrees/` and `.audit/` are ignored.
- Hooks: `.claude/settings.json`, `.claude/hooks/`, `.githooks/`, `git config core.hooksPath`. Note per-edit hooks that run a whole type check or build, since parallel agents stack them. Note hooks or scripts that still name a retired process.
- Skills: `.claude/skills/`. A copy of a pstack skill under the same name is stale the day pstack updates.
- Gates: `package.json` scripts, `Makefile`, `justfile`, or the equivalent. Which command is the fast pre-commit gate, and which is the full one.
- Landing: `.github/workflows/` and their state (`gh api repos/{owner}/{repo}/actions/workflows`), whether PRs are used (`gh api "repos/{owner}/{repo}/pulls?state=all&per_page=5"`), any local merge script, and bot PRs such as Dependabot.
- Records: a handoff or status document, a decision log or ADR folder, and old process documents that nothing reads any more.
- Verification: `.claude/skills/verify*`, and the user's `pstack-models.md` (see **setup-pstack**).

## 2. Report the gaps, then settle the open choices

Show a table of the findings, most consequential first. Mark which gaps this skill fills and which need the owner, such as hook files, CI settings, or anything a guard blocks.

Then settle what only the owner knows, in one question round with a recommended answer on each:

- Decisions a person keeps (release and deploy, real accounts and data, deletion, committed test expectations, public API or storage format changes, new dependencies, behavior that departs from the spec).
- How work lands: PR with remote CI, PR as a hand-off only with a local gate, or a local merge script with no PR. Who pushes the default branch.
- Where decisions are recorded, if the repository has no place yet. Recommend `docs/decisions/`.

Infer what the repository already answers and do not ask it again.

## 3. Fill the gaps

Add to existing files. Never replace or reorder what the owner wrote. Leave files a hook guards untouched and list them for the owner.

1. **Instructions.** Add the missing sections of [templates/claude-md.md](templates/claude-md.md) to `CLAUDE.md` (or `AGENTS.md` when that is the repository's file). Keep it short. Link to documents instead of copying them in.
2. **`.gitignore`.** Add the lines in [templates/gitignore.txt](templates/gitignore.txt). When `.agents/` is ignored whole, replace that one line with `.agents/*` and `!.agents/playbooks/`.
3. **Project playbook.** Write `.agents/playbooks/project.md` from [templates/playbook.md](templates/playbook.md). Drop the sections that do not apply, such as Shipping and Babysit when the repository has remote CI and merges PRs on the forge. Fill every `<…>`.
4. **Decision log.** Create `docs/decisions/0000-template.md` from [templates/decision.md](templates/decision.md), unless the repository already has a decision log.
5. **Handoff.** Create `docs/HANDOFF.md` from [templates/handoff.md](templates/handoff.md), unless one exists. Fill it with the current state you found, not placeholders.

## 4. Verify

- `node <plugin>/skills/poteto-mode/scripts/check-playbooks.mjs` prints that every project playbook matches. Break one quoted anchor in a scratch copy and confirm the check fails, so you know it reads the file.
- `git check-ignore -v .agents/playbooks/project.md` prints nothing, and `git check-ignore .claude/worktrees/x .audit/x.tsv` lists both.
- Run the fast gate the instructions now name. A failure that predates this change is reported in one line, not fixed here.
- Read the instructions back as a new agent would: each owner-only decision, gate, landing step, handoff document, and decision log is findable from `CLAUDE.md` alone.

## 5. Hand back

Commit by path with the repository's commit format. Land it the way the instructions you just wrote say.

Reply with what was missing and what you filled, the choices the owner made, what is left for the owner (hook files, CI settings, guarded paths), and the check output. Then offer, once each, `/create-verification-skill` when the repository has no verify skill, and `/setup-pstack` when there is no model sheet.
