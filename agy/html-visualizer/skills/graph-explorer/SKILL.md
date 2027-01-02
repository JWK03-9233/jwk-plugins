---
name: graph-explorer
description: Builds a page that lets the reader explore an existing system, algorithm, protocol, architecture or codebase as a fixed node-edge graph, with tabs, a sidebar explaining each node and relation, and an optional role experience that tells one incident scene by scene. Use it when the user asks for a node-edge graph page, structure map, relation map, dependency or data-flow map of such a system ("노드-엣지 그래프", "구조도 페이지", "관계도", "의존성 지도"), asks for a role experience on one ("역할 체험"), or asks to add or change a tab, node, relation or scenario in an existing graph explorer page. The content is prewritten JSON in a fixed template and computes nothing. Do not use it for a curriculum, course, step-by-step or hands-on lesson, for a simulation or any page whose results change with the reader's input, for a single diagram in a chat reply, or for a plain request to explain or learn a topic, even when the subject is itself a graph, such as an ontology or a knowledge graph.
---

# Graph explorer

> On Antigravity, `<plugin-root>` is the folder that holds this skill's `skills/` folder. Write its absolute path in every command. Claude tool names below mean these Antigravity tools: `Read` `read_file`, `Write` `write_file`, `Edit` `edit_file`, `Bash` `run_command`, `Glob` `rg --files` through `run_command`, `WebSearch` `search_web`, `WebFetch` `search_web` or `curl` through `run_command`, `AskUserQuestion` `ask_question`. To start an agent this skill names, call `invoke_subagent` with the matching `TypeName` from `<subagents>`, put the absolute `<plugin-root>` in its `Prompt`, and omit `Model`.

One HTML file with tabs, one graph per tab. Clicking a node opens a sidebar with its description, facts, code and every relation to its neighbours. A graph can also carry a **role experience**: one incident told from start to finish in about ten scenes. In each scene the reader is the part that acts then, decides what to do, and sees the consequence on a small table of the whole situation. A note button at the top right collects questions with their answers.

Everything the reader sees comes from JSON in `data/`. `bundle.py` checks that JSON and embeds it in `index.html`. So every job is the same loop: **edit `data/`, run `bundle.py`, look.** Never edit `index.html` by hand for content.

```
<project>/index.html        the page; generated content, fixed template
<project>/data/graphs.json  tab list: which title is which file
<project>/data/<id>.json    one graph: kinds, edgeTypes, groups, nodes, edges, scenarios, notes
```

`<skill>` below is this skill's folder. If `python` is missing, use `python3` (or `py` on Windows). The scripts need nothing installed. In your own one-off Python on Windows, set `PYTHONUTF8=1` before printing graph text.

## Which job is it?

First find the project. If the user has only a finished page and no `data/`, rebuild one in a new folder beside it; the page they gave is only read. Keep that folder and tell the user it is the source for later changes:

```bash
python <skill>/scripts/bundle.py --extract <page.html> <project>
```

Then open `data/graphs.json` to see which file the request is about.

| The user asks for | Edit | Read first |
|---|---|---|
| A new page | scaffold, then author each graph (below) | `references/authoring.md` |
| A new tab or topic | scaffold only the new tab, then author it | `references/authoring.md` |
| A new node | that graph's `nodes`, plus at least one edge in `edges`, plus the innermost `groups` entry it belongs to, if any | `references/schema.md` |
| A new relation | `edges` | `references/schema.md` |
| More detail on a node or relation | the node's `detail`; a relation's `desc` | `references/authoring.md`, point 9 |
| An answer to a question ("왜 …야?", "이 부분 더 설명해줘"), or the text copied from the page's note button | `notes` in the graph it belongs to: the question, your answer, the node. Say the answer in chat too | `references/schema.md`, notes |
| Rename or reorder tabs, page title | `graphs.json`; keep the ids. The overview heading is separate: `meta.overview.title` in the graph | nothing |
| A role experience, scenario, or "become a part of it" | that graph's `scenarios`. If `--extract` said the template is old, run `bundle.py --upgrade <project>` first | `references/scenarios.md` |
| Remove or rename a node id | `nodes`, then every `edges`, `groups`, `meta.start` and `scenarios` entry that names it | the audit lists what you missed |
| A change to how the page looks or behaves | the project's own `index.html` | tell the user a later `--upgrade` replaces it (the old page is kept beside it) |

When you change something that exists: keep the ids, match the language and tone around it, reuse the `kinds` and `edgeTypes` already there, and leave the other tabs alone. If nodes have `x`/`y`, a new node needs them too: pick a free spot beside its neighbours.

Small edits you make yourself, answers to questions included. Detail for a whole graph is author work. New graphs and scenarios go to subagents, as below.

## Who does what

You plan, brief, check and deliver. Content that has to be deep and right goes to a subagent that does nothing else. Run these in order for each graph, because they work on the same file; different graphs run in parallel.

1. **Graph author**: writes `data/<id>.json` following `references/authoring.md`.
2. **Scenario author**, if the graph gets a role experience: adds `scenarios` following `references/scenarios.md`. A separate agent, started after the graph is final, since every message in the story must be an edge that exists. If it reports a missing edge the system really has (often a refusal or an error reply), add the edge to the graph and let it continue.
3. **Fact reviewer**: a fresh agent that did not write the content. It reads the file, changes nothing, and reports wrong or doubtful claims with the correction and source.

Without subagents, do the three passes yourself, one after another, adding missing edges as you find them.

Brief for 1 and 2 (they know only what you write, so carry over the user's own words on scope, audience and language):

> Write `<project>/data/<id>.json`: a graph of <subject> at the level of <level>, for <audience>, in <language>. Cover <must-include>; leave out <out of scope>. Other tabs: <titles>; don't repeat them. [Or: Add a role experience about <problem> to `<project>/data/<id>.json`; change only its `scenarios`.] Read and follow `<skill>/references/authoring.md` [or `scenarios.md`]. Change no other file. Run `python <skill>/scripts/audit.py --graph <file>` until it has no errors. Report counts, audit result, and every fact you were unsure of.

Brief for 3:

> Fact-check `<project>/data/<id>.json` against <primary sources: RFC, paper, docs, code>. Check each desc, fact, code line, edge direction, and in `scenarios` each right and wrong answer: is the right one really what this system does, and does each wrong one really lead to the stated result? For a new story, also read it as someone who has never met the subject, and list what you had to read twice. Change nothing. List each problem with its JSON location, the correction, and your source or "from memory".

Send corrections back to the same author rather than rewriting big pieces yourself.

## New page or new tab

Settle what each tab covers: one mechanism at one level of detail, about 10 to 40 nodes. Split a big subject into tabs. Decide yourself when the request is clear, and say what you chose. Then scaffold, on one line:

```bash
python <skill>/scripts/new_project.py <project> --title "페이지 제목" --summary "한 줄" --graph overview:"전체 구조" --graph write-path:"쓰기 경로"
```

On an existing project, pass only the new `--graph`; everything else is kept.

## Check and deliver

```bash
python <skill>/scripts/bundle.py <project>
```

It audits first and writes nothing if there are errors. It then lists which tabs were added, changed and unchanged: make sure only the ones you meant to touch moved. Fix warnings or be able to defend them. If it says the template is old, run `bundle.py --upgrade <project>`. That keeps the previous page as `index.before-upgrade.html`; if someone had customized it, carry those changes over.

Read the result yourself for what a script can't judge: one level throughout, no vague relation ("관련", "사용"), no arrow pointing the wrong way.

Then look at it. `index.html` opens straight from disk, and `index.html#<tab>--<node>` opens with that node selected, which is the easy way to take screenshots. Check each changed tab, one narrow width (about 375 px), and play each new story through to its end.

**Bake the layout** when the page goes to a phone or a sandboxed viewer (the Claude app's file viewer, an attachment), so it does not depend on cdnjs there. Open `index.html` in a browser that can reach cdnjs, let each tab lay out, and read every node's centre from the drawing: for each `#nodes .nd`, the element's transform gives its top-left and its `rect` its size, and `data-n` is the node's index in that graph's `nodes`. Write the rounded centres into `data/<id>.json` as `x`/`y` for every node, check each label matches, and run `bundle.py` again. The page then skips dagre for that tab. Later new nodes need coordinates too (see `schema.md`).

Deliver that one file:
- **To send:** `python <skill>/scripts/bundle.py <project> <good-name>.html` also writes a copy under a name that means something to the person who gets it. If they gave you an HTML file, put the result beside it under a new name.
- **claude.ai artifact:** `index.html` only, and switch on the note button's AI as in "In-page AI" below.
- **In a repo:** the whole folder, so `data/` stays editable.

## In-page AI

On claude.ai the note button can let the reader ask Claude inside the page. The answer uses the graph as context and the reader's own Claude usage, and is saved privately to their account. The template has all the code; the artifact only has to declare what it may use:

```json
{ "sample": {}, "db": {}, "user": {} }
```

Declare it with the artifact tool's capability setting (`declare_capabilities` where that exists), before saving this page on an existing artifact, after saving on a new one. Keep whatever else is already declared. Tell the user it is on.

Asked to answer the notes of such an artifact ("노트에 쌓인 질문에 답해줘"): `db_whoami` gives the user's id, and `db_list` on `data/users/<id>/lists/notes` their questions. Those with an empty `a` are waiting; `tab` and `node` say where. Write the answer into the document's `a` (`db_write`, merge), and it appears in the open page. Put it in the graph's `notes` too if other readers of the page should have it.

Without the declaration, and in a file opened from disk, the button still works: questions are kept in the browser and "에이전트에게 보낼 글 복사" hands them to an agent, who answers in `notes`.

## Notes

- The page's own buttons are in Korean. Content can be in any language.
- Opening a page contacts Google Fonts, and cdnjs for automatic layout. Offline, or when dagre fails to load or to run (some phone and sandboxed viewers), it still opens, with system fonts and a plainer layout.
- Readers can open their own JSON as an extra tab; it stays in their browser.
- `assets/examples/raft.json` has a full graph and role experience, `transformer.json` a hand layout. `new_project.py --examples` adds both as tabs.
