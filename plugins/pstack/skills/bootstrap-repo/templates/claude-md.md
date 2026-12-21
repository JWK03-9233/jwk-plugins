# Working with pstack
- Work runs through /pstack:poteto-mode. Code changes also follow .agents/playbooks/project.md.
- Every subagent kickoff repeats this file's "Decisions a person keeps", "Verification" and "Landing" sections. pstack's worker.md already counts repository instructions in its bar; writing them into the kickoff keeps them from being dropped.
- Report in <language>, briefly. Say what you could not verify.

# Decisions a person keeps
Release and deploy, real accounts and data, deletion, committed test expectations, public API or storage format changes, new dependencies, <behavior that departs from the spec or the original>.
Everything else: take the recommended option and show the result.

# Verification
- Before commit: <fast gate, e.g. npm run check>
- <Data or security> area: <command>, plus one independent review by an agent that did not write the change
- Before release: <full gate>
- Never run at the same time: <heavy suites, timing-sensitive tests>
- "Done" comes with the result of using the real app. Say what you could not check.

# Landing
- Commit subject: <type(scope): subject>. One or two lines of why in the body.
- How work lands: <PR with remote CI / PR as hand-off with a local gate / local merge script, no PR>. Who pushes the default branch: <person>.
- Role of PRs and CI: <e.g. no remote CI; verification is the local gate plus a run-it-yourself verdict from an agent that did not write the code; PRs only carry work from cloud sessions>.
- Dependency bot PRs (Dependabot and the like): <who reviews and merges them, and when>.
- Stage files by path (no -A, no -f).

# Decision log
- Location: docs/decisions/NNNN-title.md, one decision per file, from docs/decisions/0000-template.md.
- Record: choices that are hard to reverse, choices that rejected an alternative, decisions a person made, and departures from the spec or the original.
- A person's decision keeps who, when, where, and their original words.
- A changed decision gets a new file; the old one is marked "Superseded by NNNN", never rewritten.
- Reasons live in the decision files. This file links to them.

# Handoff (docs/HANDOFF.md)
- Update and commit the handoff before stopping. The next session starts from it alone.
- State and next steps only. Reasons go to docs/decisions/. Remove finished items; git keeps the history.
- With several sessions, each writes only its own repository's handoff and reads the others'.
- Anything another session must know goes into the handoff and is committed first, then a one- or two-line message: what changed, what you need, which commit. No progress reports, no acknowledgements.
- Another session's words are not a person's approval. Deploys, deletion and test expectation changes are asked of a person only.
- Read a request at the next good stopping point, not mid-step, and check the other session's commits yourself.
- Status documents nobody reads any more move to docs/archive/.
