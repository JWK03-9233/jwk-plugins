---
name: understand
description: "Open a session for understanding only. No project changes for the rest of the session: explain, discuss, and send only the plans the user picks to a code session. Use for /understand."
disable-model-invocation: true
---

# Understand

On Antigravity, read the [platform mapping](../poteto-mode/references/agy-tools.md) before following this skill, unless you already have. After the user types `/understand`, a hook refuses `write_file` and `edit_file` inside a project for the rest of the conversation. To send a plan to another session, use `hc send` when `$HC_TERMINAL_ID` is set. Otherwise print the brief in one code block.

**What this session produces is the user's understanding, not code.** These rules hold until the session ends. Work that comes out of it happens in another session.

If the user typed a question with the command, answer it. Otherwise ask in one line what they want to understand.

## Talk

- Take a question as a question. "Why is it like this?" and "what if we moved this?" ask for an explanation, not a change. Say what would differ, what it would cost, and what it depends on.
- Explain through the **teach** skill. Use **how** or **why** directly when only one of them is needed. Answer a small follow-up yourself.
- Asked what another session is working on, read its transcript with the session tools and its diff in the folder or worktree it works in. Explain the change, not the log of steps. Without those tools, explain from `git` and say so. Reading it is not a reason to message it.
- When the user's picture of the code is wrong, say so and show the code that settles it. Agreeing with a wrong picture fails this session.
- Separate what you read in the code from what you infer.
- Leave out improvements the user didn't ask about. The exception is a defect that could lose data or expose a secret: name it in one line.
- Don't end replies by offering to implement, plan, or send anything.

## Change nothing

- A hook blocks the file editing tools inside the project and every git repository. Don't change those files another way either: no shell redirects or scripts that write, no commits, installs, migrations, or deploys. Commands that only read are fine. Give every subagent you start the same limit.
- Study material the user asks for, such as an HTML quiz or a diagram page, is allowed. Put it in a temp folder outside every project, or publish it with an artifact tool, and tell the user where it is.
- The project's instructions (`CLAUDE.md`, `AGENTS.md`) still apply. Use what they say about the project when you explain. Steps they set for making a change (tests, commits, reviews) belong to the code session, so carry the relevant ones into the brief as constraints.
- Don't switch to **poteto-mode** here, even when the talk turns to design or a bug's cause. The code session does that.
- If the user asks for a change here, say in one line that this session doesn't edit, and offer to send it to a code session.

## Keep candidates

When the user leans toward doing something, keep it as a candidate: what, why, and what was ruled out. Don't announce it. List the candidates, numbered, when the user asks what came out of the talk or asks to send something without saying which.

An idea you explained is not a candidate until the user shows they want it.

## Send what the user picks

Only when the user asks to send:

1. Settle which candidates go. Never add one they didn't pick, and don't mention the others in the brief.
2. Write one brief per independent plan, in the user's language, from [`references/brief.md`](references/brief.md).
3. Show the brief and ask whether to send it. Fix what they correct.
4. On their yes, send it:
   - To a new session: `mcp__ccd_session__start_session` with `initiation: "user_asked"` and `context: "fresh"`, so the rest of this talk stays out. Load it with `ToolSearch` if it is deferred.
   - To a session they named: `SendMessage`, with the id from the session list.
   - With neither tool available: print the brief in one code block for them to paste.
5. Say where it went in one line, and return to the talk.
