# Graph data format

Two kinds of file live in a project's `data/` folder.

## data/graphs.json — the tab manifest

```json
{
  "title": "알고리즘 그래프 탐색기",
  "summary": "한 줄 설명 (헤더에 작게 표시)",
  "graphs": [
    { "id": "transformer", "title": "Transformer 추론", "file": "transformer.json" },
    { "id": "raft", "title": "Raft 합의", "file": "raft.json" }
  ]
}
```

- One entry per tab, in tab order. `id`: lowercase letters, digits and single hyphens (it appears in the page address as `#transformer--kvc`). Not allowed: `graphs`, `settings`, `sidebar`, `customize`, `upgrade`, `downloads`.
- `file` defaults to `<id>.json` and must be a bare file name in `data/`.
- `title` is the tab label: two to four words.

## data/<id>.json — one graph

| Key | Required | What it is |
|---|---|---|
| `meta` | no | `title`, `summary`, `note`, `start`, `overview` (below) |
| `kinds` | no | node categories: `{ "<kind>": { "label", "color" } }` |
| `edgeTypes` | no | relation types: `{ "<type>": { "label", "color", "dash", "width" } }` |
| `groups` | no | dashed frames: `[{ "id", "label", "nodes": [...], "parent" }]` |
| `nodes` | **yes** | `[{ "id", "label", "sub", "kind", "desc", "facts", "detail", "code", "x", "y" }]` |
| `edges` | **yes** | `[{ "from", "to", "type", "label", "shape", "desc", "via" }]` |
| `notes` | no | answered reader questions: `[{ "node", "q", "a", "date" }]` (below) |
| `scenarios` | no | role experiences played over this graph; the format is in `scenarios.md` |

### meta
- `title`: the graph's name. `summary`: one line on what the graph shows.
- `note`: a small line under the overview, for provenance or caveats ("샘플 · 수치는 Llama 2 7B 기준").
- `start`: node id selected when the tab opens. Leave empty to open on the overview.
- `overview`: `{ "title", "sub", "desc" }` for the overview panel. `desc` is 2 to 4 sentences: the whole mechanism in one breath.

### kinds and edgeTypes
- `color`: `gray`, `green`, `blue`, `orange`, `teal`, `red`, `ink`. These adapt to dark mode; a `#hex` works but stays the same colour in both themes, so use one only for a brand colour. Two types may share a colour if their `dash` differs.
- `dash` (edgeTypes only): `solid`, `dashed`, `dotted`, `long`. `width`: 1 to 5, default 1.6.
- Use 3 to 5 kinds and 3 to 5 edge types. Colour carries category: give colour to what the reader must notice, and `gray` to the routine rest. `green` and `teal` look alike in dark mode, so don't use both.

### nodes
- `id`: unique, letters/digits/hyphens. `label`: a short noun (about 12 Korean or 20 Latin characters). `sub`: a one-line tag under it, often the English or code name.
- `desc`: what the node does and why it matters, 2 to 4 sentences.
- `facts`: `[["key", "value"], ...]` for numbers, shapes, complexity or config. Short values.
- `detail`: `[["heading", "text"], ...]`, the part that teaches: 2 to 4 sections of 2 to 5 sentences under `desc` and `facts`. What to put there is in `authoring.md`. The text may use a blank line for a new paragraph, lines starting with `- ` for a list, `` `code` ``, `**bold**` and a ``` fence. Nothing else is formatted, and HTML shows as plain text.
- `code`: a few lines of pseudo-code or real code. Newlines as `\n`.
- `x`, `y`: give them to **every** node or to **none**. With none, the page lays the graph out automatically (top to bottom, dagre). Hand coordinates only pay off for a graph the reader will study closely, or for a page opened where cdnjs may not load (phones, sandboxed viewers), where coordinates baked from the auto layout keep it without the network; a partial set is an error. So when you add a node to a graph that has coordinates, give it some too, at least 190 apart sideways or 90 up and down from its neighbours.

### edges
- `from`, `to`: node ids. Direction is the direction of the relation (data flows from → to; a writer points at what it writes; a controller points at what it controls).
- `type`: an `edgeTypes` key. `label`: a few words, drawn on the line when either end is selected.
- `shape`: what crosses the edge: a tensor shape, message fields, a type. Shown in code style.
- `desc`: what passes and what the target does with it, 1 to 3 sentences. This is what the sidebar shows under "들어오는/나가는 관계", so it is read from either end.
- No self-loops (`from` = `to`): the focus view cannot show them. Put a recursive relation (a commit's parent commit, a tree's subtree) in the node's `desc`.
- `via`: hand layout only. An x coordinate to route a long or backward edge around the side.

### groups
- `nodes` lists the node ids directly inside the frame. A node belongs to at most one group: list it in the innermost one.
- `parent` nests a group in another; the outer frame grows to hold it.

### notes
The question list behind the note button at the top right. One entry per question, oldest first.
- `q`: the reader's question in their own words, tidied. `a`: the answer, formatted like `detail`.
- `node`: the node it is about, so the note links to it. Leave it out for a question about the whole graph.
- `date`: `YYYY-MM-DD`, optional.
- If the answer shows that a node's text was wrong or missing something every reader needs, fix the node as well.
