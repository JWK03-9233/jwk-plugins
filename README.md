# jwk-plugins

JWK03-9233의 Claude Code 플러그인 모음입니다. 마켓플레이스 하나에 세 플러그인이 들어 있습니다.

| 플러그인 | 설명 |
|---|---|
| `study-quiz` | 주제를 조사해 출처가 달린 학습 노트와 퀴즈를 HTML 한 장으로 만든다. |
| `graph-explorer` | 복잡한 알고리즘이나 시스템을 인터랙티브한 노드-엣지 그래프 페이지로 만든다. |
| `pstack` | poteto의 pstack을 Claude Code로 옮긴 에이전트 워크플로 모음 (원저작: Lauren Tan, 라이선스는 `plugins/pstack/LICENSE` 참고). |

## 설치

```
/plugin marketplace add JWK03-9233/jwk-plugins
/plugin install study-quiz@jwk-plugins
/plugin install graph-explorer@jwk-plugins
/plugin install pstack@jwk-plugins
```

## 구조

각 플러그인은 `plugins/<이름>/` 아래에 있고, `.claude-plugin/marketplace.json`이 이들을 상대 경로로 등록합니다.
