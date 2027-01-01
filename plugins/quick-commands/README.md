# quick-commands

메시지 첫 단어로 부르는 프롬프트 모음. 대소문자는 구분하지 않는다. `/easy`처럼 슬래시로도 부를 수 있다.

```
Easy                      직전 답변을 쉽게 다시 설명
Prereq 훅과 서브에이전트    그 주제의 사전지식 표
Commands                  명령어 목록
Quickcommand 하고 싶은 말  알맞은 명령을 골라 바로 실행. 말이 없으면 목록
```

| 묶음 | 명령어 |
|---|---|
| 이해 | Easy, Prereq, Why, Algorithm, Forexample, Dissect, Deepdive, Proof, Codebrief |
| 검증과 탐구 | Verify, Counter, Investigate, Landscape, Ladder |
| 목표 | Aim → Roadmap 또는 Toolstack |
| 도전 | Moonshot |
| 이해 확인 | Testme, Teachback |
| 정리 | Park, Where, Handoff |

Aim은 목표를 정한 뒤 Roadmap이나 Toolstack을 추천한다. "응"이나 명령어 이름으로 답하면 정한 목표로 이어진다.

Codebrief는 `Codebrief https://github.com/owner/repo`처럼 레포 주소를 주면 목적, 사용 흐름, 구조도, 스택, 연결 방식을 1~2쪽으로 정리한다.

Landscape는 `Landscape 캐릭터를 자연스럽게 걷게 하기, Blender 초보`처럼 목표와 상황을 주면 방법들을 계열별로 넓게 비교한다. 한 질문을 깊게 파려면 Investigate, 쓸 도구를 상의하며 고르려면 Toolstack을 쓴다.

Ladder는 `Ladder oref0의 calculate.js`처럼 출발점을 주고 시작한다. 이후 `↓` `↑` `→` `?` `지도`만 보내며 움직인다. `아래` `위` `옆` `쉽게`로 써도 된다.

Moonshot은 `Moonshot 확률과 통계 2단원, 게임 만들기`처럼 학습 범위와 관심사를 주면, 그 범위를 알아야만 풀리는 상황을 내고 해결할 때까지 같이 길을 찾는다. 도중에 `힌트` `되돌리기` `지도` `다른 상황` `더 어렵게` `더 쉽게` `그만`을 쓸 수 있다.

Quickcommand는 `quickcommand로 이거 쉽게 설명해줘`, `이거 퀵커맨드로 검증해줘`처럼 문장 안에 써도 된다. 고른 명령은 답의 첫 줄에 나온다.

Deepdive는 명령어를 쓰지 않아도 "교과서처럼", "챕터로", "깊이 있게" 설명해 달라고 하면 Claude가 스스로 부를 수 있다. "자세히"만으로는 부르지 않는다. Moonshot도 배우는 범위로 도전 상황을 내 달라고 하면 스스로 부를 수 있다. 나머지는 직접 부를 때만 실행된다.

Quickcommand는 고른 명령의 파일만 읽는다. 훅은 이 플러그인의 `commands/*.md`를 읽는 것만 확인 창 없이 허용한다.

## 관리

- `commands/<이름>.md` 하나가 명령어 하나다. 파일을 추가하거나 지우면 명령어도 생기거나 없어진다. 이름은 영문 소문자로 쓰고, 맨 위에 `description`을 넣는다. `{대상}`은 명령어 뒤에 쓴 말을 뜻한다. `next: roadmap, toolstack`처럼 적으면 이어서 실행할 명령의 프롬프트가 함께 들어간다.
- `rules.md`는 모든 세션에 들어가는 공통 규칙과 기본 문체다. 명령어를 쓰지 않는 대화에도 적용된다.

- `skills/<이름>/SKILL.md`도 명령어 하나가 된다. 여러 턴에 걸쳐 상태를 지켜야 하는 명령만 이렇게 만든다.

Moonshot 말고는 파일에 상태를 저장하지 않는다. Park 목록은 그 대화에만 있다.

### Moonshot의 구조

`skills/moonshot/` 안에 모두 있다. `agents/moonshot-*.md`는 같은 지침을 서브에이전트로 실행할 때만 쓴다.

| 파일 | 맡는 일 |
|---|---|
| `SKILL.md` | 턴마다 밟을 절차와 말투 |
| `references/designer.md` | 상황과 기대 답변을 정해 `design.json`에 쓴다 |
| `references/judge.md` | 답을 기대 항목과 하나씩 대조한다 |
| `scripts/moonshot.mjs` | 설계 검사, 기록, 힌트 단계, 판정 계산, 마무리 자료 |

claude.ai 채팅에서는 코드 실행을 켜야 한다. 훅과 서브에이전트가 없어서 Claude 하나가 설계와 판정까지 맡고, 기록은 채팅의 임시 작업 공간에만 남는다. 한 판은 같은 대화에서 끝낸다.

진행 기록은 프로젝트의 `.moonshot/<이름>/`에 남고 git에는 올라가지 않는다. 대화가 압축되거나 새 세션을 열어도 `Moonshot 이어서`로 잇는다. `design.json`에는 정답이 있으니 끝나기 전에 열지 않는다. 훅은 이 스크립트 실행과 `design.json` 쓰기를 확인 창 없이 허용한다. 확인 창에 정답이 보이기 때문이다.

테스트: `node --test tests/*.test.mjs`

필요: Node.js
