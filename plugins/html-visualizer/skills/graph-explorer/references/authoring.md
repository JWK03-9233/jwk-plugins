# Authoring one graph

This is the whole job of whoever writes a graph file, main agent or subagent. You write exactly one file, `data/<id>.json`, in the format of `schema.md`, and you change nothing else: not `index.html`, not `graphs.json`, not another tab's file.

## What a good graph is

The reader clicks a node and expects to learn two things: what this piece is, and how it relates to each neighbour. The graph earns its place over a paragraph of prose only if the relations are precise. So the edges come first. Then give each node enough `detail` that a reader who stops there has understood the piece, not just been told its name.

1. **Pick the level.** One graph is one mechanism at one level of detail: about 10 to 40 nodes. If you need more, the subject wants two tabs (say, "overview" and "inside the attention block"). Tell whoever briefed you instead of cramming.
2. **Nodes are things that act or hold state**: components, steps, data stores, actors, decisions. Not adjectives or topics. Name them the way practitioners do. A message or artifact (a token, a commit) is a node when it has its own story: made here, checked there, stored elsewhere. Otherwise it is the `shape` of an edge.
3. **Edges say exactly what passes.** For each edge ask: what crosses it (data, a message, a signal, ownership)? In which direction? What does the target do with it? If the honest answer is "they're related", it isn't an edge.
4. **Type the edges.** 3 to 5 types the reader can tell apart at a glance: main data flow, state read/write, control or timing, feedback or loops, bypass. Name them for this domain ("메시지", "역할 전이"), not generically.
5. **Write descs for both ends.** An edge desc is shown on the source's card and on the target's card. Write it so it reads well from either: name what moves and what changes because of it.
6. **Facts are checkable.** Numbers, shapes, complexities, defaults, protocol fields. Use the subject's real values, and say in `meta.note` which version or source they follow. When you are unsure of a number, leave it out rather than guess. The same goes for behaviour: if you aren't sure the system does it, don't state it. Use primary sources (spec, paper, docs, code) if you can reach them.
7. **Show the order if there is one.** A protocol or pipeline reads as a sequence, but edges have none. Start the main path's edge labels with ①, ②, ③ and tell that path in `meta.overview.desc`.
8. **Watch the hubs.** A node with more than about 10 relations on one side is hard to read. Split it, or drop the relations that teach nothing.
9. **Teach in `detail`.** `desc` is the short answer; `detail` is what a good colleague would say next. Give each node 2 to 4 sections, choosing what this node needs:
   - how it works, step by step, with one worked example in real numbers or a concrete situation ("길이 5인 프롬프트라면…")
   - why it exists: what goes wrong without it, or which alternative was rejected and why
   - what people get wrong, edge cases, limits, what to look at when it fails in practice
   Use headings that say something about this node ("왜 √d로 나누나", "리더가 둘로 보이는 순간"), not the same template on every card. Don't repeat `desc`, `facts` or the edge descriptions. Explain a term the first time this node needs it. A small node can have one section; padding is worse than short.
10. **Leave out coordinates** unless your brief asks for a hand layout. Auto layout is good enough for most graphs, and hand coordinates are slow to get right. The one other case is a page that will be opened on a phone or in a sandboxed viewer (a file sent to the Claude app, an attachment): auto layout needs dagre from cdnjs, and where that is blocked or fails the page falls back to a plain row layout. For such a page, bake the auto layout in as coordinates after the graph is final; see "Bake the layout" in `SKILL.md`.

## Steps

1. Read the brief: subject, level, audience, language, and anything to include or skip.
2. List nodes and edges in your head or a scratch note first; check that every node has at least one edge and the graph is connected.
3. Write `data/<id>.json`. Write content in the brief's language (Korean by default); keep ids ASCII.
4. Run the audit and fix what it reports:
   ```bash
   python <skill>/scripts/audit.py --graph <project>/data/<id>.json
   ```
   Errors must go. Fix warnings too unless you have a reason; if you leave one, say why in your report.
5. Report back in a few lines: node and edge counts, the edge types you chose, the audit result, and any fact you were unsure of and left out.

## Example of the bar

A weak edge:
```json
{ "from": "kvc", "to": "score", "type": "data", "label": "K", "desc": "키를 전달한다." }
```
A good edge:
```json
{ "from": "kvc", "to": "score", "type": "state", "label": "K 전체 읽기",
  "shape": "[B, 32, T_ctx, 128]",
  "desc": "과거와 현재의 모든 키를 읽는다. 디코드 단계의 연산량은 작지만 이 읽기의 메모리 대역폭이 속도를 좌우한다." }
```
The good one says what moves, its shape, which kind of relation it is, and why the reader should care.

A slice of a finished graph at the bar (adapted from `assets/examples/raft.json`), showing how types, a node and its edges fit together:
```json
{
 "kinds": { "role": { "label": "서버 역할", "color": "green" }, "state": { "label": "서버 상태", "color": "orange" } },
 "edgeTypes": {
  "msg":   { "label": "메시지",       "color": "blue" },
  "trans": { "label": "역할 전이",    "color": "green",  "dash": "long", "width": 2.4 },
  "timer": { "label": "타이머·제어",  "color": "orange", "dash": "dotted" }
 },
 "nodes": [
  { "id": "candidate", "label": "후보", "sub": "Candidate", "kind": "role",
    "desc": "선거 타이머가 만료된 팔로워가 후보가 된다. 임기를 1 올리고 자기에게 투표한 뒤 모든 서버에 RequestVote를 보낸다. 과반 득표면 리더, 다른 리더의 AppendEntries를 받으면 팔로워, 표가 갈리면 다음 타임아웃이 끝났을 때 새 선거를 연다.",
    "facts": [["승리 조건", "과반수 득표"], ["표 갈림 대책", "랜덤 타임아웃"]],
    "code": "term += 1; voted_for = self\nbroadcast(RequestVote(term, last_idx, last_term))" },
  { "id": "etimer", "label": "선거 타이머", "sub": "Election timeout", "kind": "state",
    "desc": "팔로워와 후보가 가진 타이머. 리더의 연락 없이 시간이 지나면 선거를 시작한다. 서버마다 무작위 시간을 골라 여러 후보가 동시에 나서는 일을 줄인다.",
    "facts": [["범위", "150–300 ms (논문 예시)"]] }
 ],
 "edges": [
  { "from": "etimer", "to": "candidate", "type": "trans", "label": "만료 → 후보", "shape": "timeout",
    "desc": "타이머가 만료되면 팔로워는 후보로 전환해 선거를 연다. 후보 상태에서 다시 만료되면 새 임기로 선거를 다시 연다." },
  { "from": "candidate", "to": "leader", "type": "trans", "label": "과반 득표 → 리더", "shape": "votes > n/2",
    "desc": "과반을 얻는 즉시 리더가 되어 하트비트를 보내 다른 서버의 선거를 막는다. 한 임기에 과반을 얻을 수 있는 후보는 하나뿐이다." }
 ]
}
```
This is enough to work from; the full example files are there for a person to browse, not for you to read.
