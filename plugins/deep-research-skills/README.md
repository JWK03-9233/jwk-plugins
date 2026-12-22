# deep-research-skills

[Weizhena/Deep-Research-skills](https://github.com/Weizhena/Deep-Research-skills) (MIT, 6ce38f6)의 Claude Code 영어판을 플러그인으로 옮긴 것.

순서: `/research <주제>` → `/research-deep` → `/research-report`. 목록 보강은 `/research-add-items`, `/research-add-fields`.

언어와 모델:
- 사용자가 쓰는 언어로 답하고 결과를 쓴다. 파일의 키와 `[uncertain]` 표시는 영어로 둔다.
- 검색 에이전트는 sonnet, 요청하면 opus (예: `/research-deep opus`).
- 페이지만 읽는 일은 haiku 에이전트 `page-reader`가 맡는다.

출처:
- 공식 문서·원 논문(1등급)부터 찾고, 유지보수자 글·기술 매체(2등급), 블로그·커뮤니티(3등급) 순서로 내려간다.
- 결과마다 `sources`에 항목별 URL과 등급을 남긴다. 1~2등급 근거가 없는 값은 `[uncertain]`이 되어 보고서에서 빠진다.
- `/research-deep 신뢰 자료만`이면 3등급을 아예 쓰지 않는다.
- 등급은 모델이 판단한다. 중요한 값은 링크를 직접 확인한다.

필요: Python과 PyYAML (`pip install pyyaml`).

원본에서 바꾼 것:
- `~/.claude` 경로를 `${CLAUDE_PLUGIN_ROOT}`로 변경
- 검색 모듈을 `agents/` 밖의 `modules/`로 이동 (에이전트로 읽히지 않게)
- 에이전트 이름에 플러그인 접두어 추가
- 답변 언어를 영어 고정에서 사용자 언어로 변경
- 검사 스크립트가 `fields.yaml`의 분류 이름으로 묶은 결과도 읽도록 수정
- 검색 에이전트 기본 모델을 opus에서 sonnet으로 변경, `page-reader`(haiku) 추가
- 중국어판, Codex판, OpenCode판, 설치 스크립트, 테스트는 제외
