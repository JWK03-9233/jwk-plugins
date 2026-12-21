---
extends: feature, bug-fix, refactoring, opening-a-pr, shipping, babysit, pause-safely, session-pickup
when: Every code change in this repository, landing it, and pausing or resuming the work.
---

# Project playbook

Fits this repository's CLAUDE.md rules into the bundled playbooks.

## Feature

- **In** "Delegate code-writing to a subagent" The kickoff repeats CLAUDE.md's "Decisions a person keeps", "Verification" and "Landing".
- **After** "Verify on the matching surface." In the <data or security> area, add one independent review and <area gate>. Record a hard-to-reverse choice in docs/decisions/.

## Bug fix

- **In** "Delegate implementation to a subagent using your configured bug-fix model" The kickoff repeats CLAUDE.md's "Decisions a person keeps", "Verification" and "Landing".
- **After** "Verify on the same surface." Name the regression test after the bug number.

## Refactoring

- **In** "Delegate the mechanical edits to a subagent using your configured refactoring model" The kickoff repeats CLAUDE.md's "Decisions a person keeps", "Verification" and "Landing".

## Opening a PR

- **Replace** "Title: `type(scope): subject`" Commit and PR subjects use <format>, with one or two lines of why in the commit body.
- **Replace** "Open PRs ready, through the run's PR tool with `draft: false`." Run <fast gate> before committing. Copy the run's decision-trail rows (.audit/*.tsv) that meet the decision-log criteria into docs/decisions/. Land by <method>.

## Shipping (only when work lands without remote CI; otherwise delete this section)

- **In** "**Resolve the forge, then verify each PR independently before it lands.**" Without PRs, each branch counts as one PR. The verifier is an agent that did not write the code and runs the branch head in the real app from its own worktree. Its verdict and the head SHA go on the PR as a comment, or into docs/HANDOFF.md when there is no PR.
- **Replace** "**Land bottom-up, one PR at a time.**" Land verified branches bottom-up, one at a time, with <merge command>. A head that differs from the verified SHA is verified again. Pushing the default branch is up to <person>.

## Babysit

- **Replace** "Order: conflicts, threads, CI." The order is conflicts, then review threads, then <local gate>. Delete this line when the repository runs remote CI.

## Pause safely / Session pickup

- **After** "Write the resume note off-context." Update and commit docs/HANDOFF.md with the same content. The pstack checkpoint (.git/pstack/resume/) lives only in this clone; other machines, cloud sessions and sessions in other repositories cannot read it.
- **In** "Read the project checkpoint first" Read docs/HANDOFF.md before the checkpoint. Where they disagree, follow the committed handoff and report the difference.
