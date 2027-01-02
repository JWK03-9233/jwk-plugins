# Writing a role experience

A role experience tells **one incident, from the first scene to the last, once**. In each scene the reader is whoever acts at that moment, decides what to do, and sees what follows. They should walk away knowing what happened, in order, and why each part behaved as it did.

You add one entry to `scenarios` in an existing `data/<id>.json` and change nothing else in the file. If the story needs a relation the graph doesn't have, report it to whoever briefed you; don't bend the story or invent an edge.

The usual failure is a story only its author can follow: too many scenes, terms nobody explained, state the reader has to keep in their head. Write for someone who has never heard of this system. The graph's nodes teach the details; the story teaches the shape.

## Design it in this order

1. **Read the graph.** List its edges as `from→to`. These are the only messages you may use.
2. **Pick an everyday problem with an open question.** "재고 10개, 주문 하나, 서버가 꺼졌다. 주문은 사라질까요, 두 번 처리될까요?" works. "로그가 복제되는 과정" does not.
3. **Pick 2 to 4 actors.** An actor is *someone*, not a node: an app, a server, a worker. It moves between nodes as its part changes (server B follows, then becomes the leader).
4. **Write the plot in 7 to 10 scenes**, strictly in time order, each caused by the one before. It starts with an ordinary event and ends when the question in `problem` is answered. Drop everything the question doesn't need, however interesting; a node's `detail` is the place for it.
5. **Track the state in `board`**: 4 to 7 rows that answer "so how do things stand?", in everyday words (`["서버 A", "꺼짐"]`, `["재고", "9개"]`). Same rows, same order, in every scene. It must agree with `did`.
6. **Write the choices**, the reason, and the ending.

## Writing it

- Use no term before explaining it, and prefer the plain word: "기록에 적는다" before "로그에 항목을 추가한다", "과반수인 세 대" before "쿼럼". At most one new term per scene. The real name can come at the end, once the idea is clear.
- `sees` is the situation in 1 to 3 short sentences, ending in why a decision is needed now. The reader has seen the earlier scenes and the board; the actor has not. Where they differ, say so: "B가 주문을 처리했지만, 앱은 그 사실을 모릅니다." Speak of the actor as "나", not by name. If the right answer rests on a rule of the system, state the rule here.
- `did` is one or two sentences with a **named subject** ("서버 B가 주문을 기록에 적었다"). The next scene opens by repeating it, so it has to make sense alone.
- `why` is the lesson, in at most three sentences.
- Numbers only if the reader needs them to decide.
- Where you simplify, stay true. If the real system does one more thing, say so in a short aside and name the node that explains it.

## Choices

- 3 options: one right, two that a sensible person might pick. The reader must be able to reason out the right one from `sees` and the scenes so far.
- Build each wrong option from a real misconception, and say in `result` what it would cause *in this story*: "재고가 두 개 줄어듭니다", not "틀렸습니다".
- "Right" means what this system specifies, not what seems wise. If real implementations differ, say which version you follow.
- Options should be about equally long, and the right one should not always sit in the same place.
- A scene where nobody decides (a crash) has no `ask` and no `choices`. One or two at most.

A wrong choice shows its consequence, the reader tries again, and the story goes on as it really went. Don't write branches.

## Format

```json
"scenarios": [{
  "id": "leader-crash",
  "title": "주문을 처리하던 서버가 꺼졌다",
  "problem": "The setting, what goes wrong, and the open question. 3 to 6 sentences. A blank line starts a paragraph.",
  "actors": [
    { "id": "b", "name": "서버 B", "role": "A를 따르다가 새 리더가 된다",
      "mission": "One sentence, shown the first time the reader becomes this actor." }
  ],
  "board": [["서버 A", "리더"], ["서버 B", "주문 기록 없음"], ["재고", "10개"]],
  "steps": [
    { "actor": "b", "node": "follower",
      "title": "A에게서 연락이 끊겼습니다",
      "in":  [["follower", "etimer"]],
      "out": [["etimer", "candidate"]],
      "sees": "리더는 살아 있다는 신호를 계속 보내는데, 그 신호가 안 옵니다. B는 A가 꺼졌는지 통신이 느린지 알 수 없습니다.",
      "ask": "무엇을 할까요?",
      "choices": [
        { "text": "A가 돌아올 때까지 계속 기다린다", "result": "A가 영영 안 돌아오면 쇼핑몰도 영영 멈춥니다." },
        { "text": "정해진 시간까지만 기다리고, 그래도 없으면 선거를 연다", "result": "이유는 몰라도 됩니다. 시간이 지나면 새 리더를 뽑습니다.", "ok": true },
        { "text": "지금 바로 '이제 내가 리더'라고 알린다", "result": "다른 서버도 똑같이 나서면 리더가 여럿이 됩니다." }
      ],
      "did": "정해진 시간이 지나자 서버 B가 새 선거를 열고, 다른 서버들에게 표를 부탁했다.",
      "why": "꺼진 것과 느린 것은 밖에서 구별할 수 없다. 그래서 원인을 따지지 않고 시간만 본다.",
      "board": [["서버 A", "꺼짐"], ["서버 B", "후보 · 주문 적음"], ["재고", "10개"]] }
  ],
  "ending": { "title": "The answer to the open question", "desc": "How it turned out and the one or two ideas that made it so." }
}]
```

- The scenario's `board` is the state before the first scene; a step's `board` is the state after it. The page shows the old one until the reader has answered, then marks the rows that changed. A step that changes nothing can leave it out.
- `in` edges light up before the reader answers, `out` edges after, so don't give the answer away in `in`. Both are optional. `[from, to]` follows the graph's arrow, even when the actor is the receiver. `[from, to, "label"]` shows a different label for this scene.
- `title` and `sees` are shown before the answer: don't give it away there.
- In Korean, `title`, `problem`, `mission`, `sees`, `ask`, `result`, `ending` speak to the reader (존댓말); `did` and `why` state what happened (평서문).

## Before you report

Run the audit until it has no errors:

```bash
python <skill>/scripts/audit.py --graph <project>/data/<id>.json
```

Then check what it can't. Read only the `did` lines in a row: do they tell the whole story to someone who knows nothing? Does every `board` follow from the `did` next to it? Is every term explained before it is used?

Report: scenes and decisions, audit result, missing edges you wished for, and every claim you were unsure of. The finished example is the `scenarios` entry in `<skill>/assets/examples/raft.json`.
