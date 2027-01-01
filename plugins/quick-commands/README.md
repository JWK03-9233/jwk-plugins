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
| 이해 | Easy, Prereq, Why, Algorithm, Forexample, Dissect, Deepdive, Proof, Codebrief, Algo-perf |
| 검증과 탐구 | Verify, Counter, Investigate, Landscape, Ladder, Moonshot |
| 목표 | Aim → Roadmap 또는 Toolstack, Advisor → Landscape |
| 이해 확인 | Testme, Teachback, Hubmap |
| 정리 | Park, Where, Handoff |

Aim은 목표를 정한 뒤 Roadmap이나 Toolstack을 추천한다. "응"이나 명령어 이름으로 답하면 정한 목표로 이어진다.

Codebrief는 `Codebrief https://github.com/owner/repo`처럼 레포 주소를 주면 목적, 사용 흐름, 구조도, 스택, 연결 방식을 1~2쪽으로 정리한다.

Algo-perf는 `Algo-perf src/orders.py`처럼 코드를 주면 실행 순서대로 따라가며 단계마다 비용을 계산하고, 병목과 고칠 것을 보여준다. 알고리즘이 여럿이면 목록을 보여주고 무엇을 볼지 묻는다. 비용 없이 작동 흐름만 보려면 Algorithm을 쓴다.

Landscape는 `Landscape 캐릭터를 자연스럽게 걷게 하기, Blender 초보`처럼 목표와 상황을 주면 방법들을 계열별로 넓게 비교한다. 한 질문을 깊게 파려면 Investigate, 쓸 도구를 상의하며 고르려면 Toolstack을 쓴다.

Ladder는 `Ladder oref0의 calculate.js`처럼 출발점을 주고 시작한다. 이후 `↓` `↑` `→` `?` `지도`만 보내며 움직인다. `아래` `위` `옆` `쉽게`로 써도 된다.

Hubmap은 `Hubmap 세뇨관 수송체와 이뇨제`처럼 학습 범위나 자료를 주면, 네트워크로 그리고 여러 경로가 지나는 허브를 찾은 뒤 허브를 지나는 경로로 익히게 한다. 도중에 `지도` `지도 전체` `백지` `급한 것` `그만`을 쓸 수 있다. 한 층씩 자유롭게 탐색하려면 Ladder, 문제만 풀려면 Testme를 쓴다.

Moonshot은 `Moonshot 칼만 필터`처럼 배우는 주제를 주면, 그 지식으로 할 수 있는 뜻밖의 응용 5개를 보여준다. 여러 주제가 섞인 긴 글을 주면 주제별로 나누고, 주제들을 합쳐야 되는 응용도 하나 보여준다. 이미 된 것과 연구 중인 것을 구분한다. 목표에서 방법을 찾는 Landscape와 반대로, 지식에서 할 수 있는 일을 찾는다.

Advisor는 `Advisor GPT 같은 작은 LLM을 만들어 보고 싶어`처럼 해 보고 싶은 것을 말하면, 사수나 동네 형처럼 진짜 목적과 당연하게 여긴 가정부터 같이 짚어 방향을 잡고, 스스로 생각을 이어가게 돕는다. 방향이 잡히면 작은 일을 하나씩 시키고 결과를 같이 본다. 한 방법에만 매달리고 있을 때도 쓴다. 방법을 넓게 비교할 때가 되면 Landscape를 권하고, "응"이라고 답하면 이어서 실행한 뒤 다시 조언으로 돌아온다. 목표만 빨리 정하려면 Aim, 정해진 계획이 필요하면 Roadmap을 쓴다.

Quickcommand는 `quickcommand로 이거 쉽게 설명해줘`, `이거 퀵커맨드로 검증해줘`처럼 문장 안에 써도 된다. 고른 명령은 답의 첫 줄에 나온다.

Deepdive는 명령어를 쓰지 않아도 "교과서처럼", "챕터로", "깊이 있게" 설명해 달라고 하면 Claude가 스스로 부를 수 있다. "자세히"만으로는 부르지 않는다. Advisor도 어디서부터 시작할지 조언을 구하면, Algo-perf도 코드의 속도나 비용을 물으면 스스로 부를 수 있다. 나머지는 직접 부를 때만 실행된다.

Quickcommand는 고른 명령의 파일만 읽는다. 훅은 이 플러그인의 `commands/*.md`를 읽는 것만 확인 창 없이 허용한다.

## 관리

- `commands/<이름>.md` 하나가 명령어 하나다. 파일을 추가하거나 지우면 명령어도 생기거나 없어진다. 이름은 영문 소문자로 쓰고, 맨 위에 `description`을 넣는다. `{대상}`은 명령어 뒤에 쓴 말을 뜻한다. `next: roadmap, toolstack`처럼 적으면 이어서 실행할 명령의 프롬프트가 함께 들어간다.
- `rules.md`는 모든 세션에 들어가는 공통 규칙과 기본 문체다. 명령어를 쓰지 않는 대화에도 적용된다.

파일에 상태를 저장하지 않는다. Park 목록은 그 대화에만 있다.

필요: Node.js
