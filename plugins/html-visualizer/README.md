# HTML Visualizer

배우고 싶은 내용을 HTML 페이지로 만들어 주는 Claude Code 스킬 묶음입니다.

| 스킬 | 하는 일 | 필요한 것 |
|---|---|---|
| `graph-explorer` | 시스템을 노드-엣지 그래프 페이지로 만듭니다. | Python 3 |
| `study-quiz` | 주제를 조사해 출처가 달린 학습 노트와 퀴즈 페이지를 만듭니다. | Node.js |

## 설치

Claude Code에서 차례로 입력합니다.

```
/plugin marketplace add JWK03-9233/jwk-plugins
```

```
/plugin install html-visualizer@jwk-plugins
```

## study-quiz

"이 주제 정리하고 문제 내줘"처럼 말하면 됩니다. 결과는 `study-quiz-out/<주제>/index.html`에 생깁니다.

## graph-explorer

복잡한 알고리즘이나 시스템을 노드와 관계의 그래프로 풀어 보여 주는 스킬입니다. Claude에게 주제를 말하면 HTML 파일 하나를 만들어 줍니다. 더블클릭하면 바로 열립니다.

- **그래프:** 노드를 누르면 예시를 곁들인 상세 설명, 핵심 수치, 코드와 함께 이웃 노드와 무엇을 왜 주고받는지 나옵니다. 탭마다 다른 그래프를 담을 수 있습니다.
- **역할 체험:** 사건 하나를 처음부터 끝까지 장면 순서로 따라갑니다. 장면마다 그 순간 움직이는 구성원이 되어 무엇을 할지 고르고, 결과와 전체 상황을 바로 확인합니다.
- **질문 노트:** 오른쪽 위 버튼으로 궁금한 점을 적습니다. claude.ai 아티팩트에서는 Claude가 그 자리에서 답합니다(보는 사람의 Claude 사용량을 씁니다). 내려받은 HTML에서는 질문을 모아 에이전트에게 보낼 수 있습니다.

### 사용

평소처럼 말하면 됩니다.

- "OAuth 로그인 흐름을 그래프로 보여줘. 토큰 갱신은 따로 탭으로."
- "이 HTML에 TCP 혼잡 제어 탭을 추가해줘."
- "Transformer 탭에 Speculative decoding 노드를 추가해줘."
- "Raft 탭에 리더가 죽는 상황을 역할 체험으로 만들어줘."
- "이 질문의 답을 노트에 넣어줘. 왜 꼭 과반수여야 해?"

예제를 바로 보려면 저장소의 `plugins/html-visualizer` 폴더에서 두 명령을 차례로 실행하고 `demo/index.html`을 엽니다.

```
python skills/graph-explorer/scripts/new_project.py demo --title "예제" --examples
```

```
python skills/graph-explorer/scripts/bundle.py demo
```

### 구조

내용과 화면이 나뉘어 있습니다. Claude는 `data/*.json`에 내용만 쓰고, 화면은 고정된 템플릿이 그립니다.

| 위치 | 역할 |
|---|---|
| `skills/graph-explorer/SKILL.md` | 요청별로 무엇을 고치고 누가 맡는지 |
| `references/authoring.md`, `schema.md` | 그래프 쓰는 법과 데이터 형식 |
| `references/scenarios.md` | 역할 체험 쓰는 법과 형식 |
| `scripts/bundle.py` | 데이터를 검사하고 HTML 하나로 묶기 |
| `assets/template/index.html` | 화면 템플릿 |

### 알아 둘 점

- 만들어진 페이지를 열면 Google Fonts에서 글꼴을, cdnjs에서 자동 배치 라이브러리(dagre)를 불러옵니다. 오프라인에서도 열리지만 글꼴과 배치가 단순해집니다.
- 내용은 AI가 씁니다. 중요한 결정에 쓰기 전에는 원문을 확인하세요.
