# quick-commands

메시지 첫 단어로 부르는 프롬프트 모음. 대소문자는 구분하지 않는다. `/easy`처럼 슬래시로도 부를 수 있다.

```
Easy                      직전 답변을 쉽게 다시 설명
Prereq 훅과 서브에이전트    그 주제의 사전지식 표
Commands                  명령어 목록
```

| 묶음 | 명령어 |
|---|---|
| 이해 | Easy, Prereq, Algorithm, Forexample |
| 검증과 탐구 | Verify, Counter, Investigate |
| 목표 | Howto, Toolstack |
| 이해 확인 | Testme, Teachback |
| 정리 | Park, Where, Handoff |

## 관리

- `commands/<이름>.md` 하나가 명령어 하나다. 파일을 추가하거나 지우면 명령어도 생기거나 없어진다. 이름은 영문 소문자로 쓰고, 맨 위에 `description`을 넣는다. `{대상}`은 명령어 뒤에 쓴 말을 뜻한다.
- `rules.md`는 모든 세션에 들어가는 공통 규칙과 기본 문체다. 명령어를 쓰지 않는 대화에도 적용된다.

파일에 상태를 저장하지 않는다. Park 목록은 그 대화에만 있다.

필요: Node.js
