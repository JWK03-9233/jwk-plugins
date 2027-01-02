# jwk-plugins

JWK03-9233의 Claude Code 플러그인 모음입니다. 마켓플레이스 하나에 여섯 플러그인이 들어 있습니다.

| 플러그인 | 설명 |
|---|---|
| `html-visualizer` | 복잡한 시스템을 노드-엣지 그래프로 탐색하는 `graph-explorer`와 학습 노트·퀴즈를 만드는 `study-quiz` 두 스킬 묶음. |
| `pstack` | poteto의 pstack을 Claude Code로 옮긴 에이전트 워크플로 모음 (원저작: Lauren Tan, 라이선스는 `plugins/pstack/LICENSE` 참고). |
| `deep-research-skills` | 조사 목록을 만들고 항목별 병렬 에이전트로 심층 조사해 보고서를 만든다 (원저작: Weizhena, MIT). |
| `quick-commands` | 자주 쓰는 프롬프트를 `Easy`, `Roadmap`처럼 단어 하나로 부른다. |
| `youtube-scripts` | 유튜브 영상·재생목록·채널의 자막을 대화로 범위를 정해 txt 파일로 저장한다. |
| `chrome-skills` | Claude in Chrome에서 쓰는 스킬 모음. 아직 스킬이 없다. |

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

## Antigravity (agy)

`agy/<이름>/`은 `plugins/<이름>/`에서 생성한 Antigravity용 플러그인입니다. 직접 고치지 않습니다. 아직 스킬이 없는 `chrome-skills`는 뺐습니다.

```
node tools/agy/build.mjs                  # agy/ 다시 생성
node tools/agy/build.mjs --check          # 원본과 어긋났는지 확인
node --test tools/agy/build.test.mjs      # 훅과 변환 결과 시험
agy plugin validate agy/pstack            # Antigravity 검증기
```

`plugins/`나 `tools/agy/`를 고치면 다시 생성해 함께 커밋합니다. Antigravity에서만 쓰는 훅과 도구 대응표는 `tools/agy/overlay/<이름>/`에 있습니다. pstack 스킬마다 다른 안내는 `tools/agy/pstack-notes.mjs`에 적으면 그 스킬에만 들어갑니다. `overlay/pstack`의 `agy-tools.md`와 `session-start.md`는 [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude) 1.0.4에서 가져왔습니다.

이 레포를 받은 폴더의 `agy/`를 `~/.gemini/config/plugins.json`에 적으면 다섯 플러그인이 모두 로드되고, `git pull`로 갱신됩니다. 이렇게 불러온 플러그인은 `agy plugin list`에는 나오지 않습니다. 프로젝트의 `.agents/plugins.json`은 프로젝트 밖의 경로를 불러오지 않으니 전역 파일에 적습니다.

```json
{ "entries": [{ "path": "D:/path/to/jwk-plugins/agy" }] }
```

`agy plugin install plugins/<이름>`은 쓰지 않습니다. 성공했다고 나오지만 pstack과 quick-commands의 훅, 에이전트 4개가 동작하지 않습니다.

필요: Node.js
