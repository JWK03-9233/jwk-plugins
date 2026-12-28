# jwk-plugins

JWK03-9233의 Claude Code 플러그인 모음입니다. 마켓플레이스 하나에 여섯 플러그인이 들어 있습니다.

| 플러그인 | 설명 |
|---|---|
| `html-visualizer` | 복잡한 시스템을 노드-엣지 그래프로 탐색하는 `graph-explorer`와 학습 노트·퀴즈를 만드는 `study-quiz` 두 스킬 묶음. |
| `pstack` | poteto의 pstack을 Claude Code로 옮긴 에이전트 워크플로 모음 (원저작: Lauren Tan, 라이선스는 `plugins/pstack/LICENSE` 참고). |
| `deep-research-skills` | 조사 목록을 만들고 항목별 병렬 에이전트로 심층 조사해 보고서를 만든다 (원저작: Weizhena, MIT). |
| `quick-commands` | 자주 쓰는 프롬프트를 `Easy`, `Roadmap`처럼 단어 하나로 부른다. |
| `youtube-scripts` | 유튜브 영상·재생목록·채널의 자막을 대화로 범위를 정해 마크다운으로 저장한다. |
| `chrome-skills` | Claude in Chrome에서 쓰는 스킬 모음. `chrome-save-text`는 열린 페이지의 본문을 `.txt`로 저장한다. |

## 설치

```
/plugin marketplace add JWK03-9233/jwk-plugins
/plugin install html-visualizer@jwk-plugins
/plugin install pstack@jwk-plugins
/plugin install deep-research-skills@jwk-plugins
/plugin install quick-commands@jwk-plugins
/plugin install youtube-scripts@jwk-plugins
/plugin install chrome-skills@jwk-plugins
```

## 구조

각 플러그인은 `plugins/<이름>/` 아래에 있고, `.claude-plugin/marketplace.json`이 이들을 상대 경로로 등록합니다.
