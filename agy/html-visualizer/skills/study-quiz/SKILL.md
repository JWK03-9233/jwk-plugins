---
name: study-quiz
description: 주제나 자료를 받아 학습 노트와 퀴즈가 담긴 HTML 페이지를 만든다. "공부 자료 만들어줘", "퀴즈 만들어줘", "이 주제 정리하고 문제 내줘" 같은 요청에 사용한다.
---

# study-quiz

> On Antigravity, `<plugin-root>` is the folder that holds this skill's `skills/` folder. Write its absolute path in every command. Claude tool names below mean these Antigravity tools: `Read` `read_file`, `Write` `write_file`, `Edit` `edit_file`, `Bash` `run_command`, `Glob` `rg --files` through `run_command`, `WebSearch` `search_web`, `WebFetch` `search_web` or `curl` through `run_command`, `AskUserQuestion` `ask_question`. To start an agent this skill names, call `invoke_subagent` with the matching `TypeName` from `<subagents>`, put the absolute `<plugin-root>` in its `Prompt`, and omit `Model`.

내용은 에이전트가 JSON으로 쓴다. 화면은 `assets/template.html`이 그린다. HTML이나 CSS를 새로 쓰지 않는다.

1. 요청에서 주제, 학습자 수준, 문항 수, 참고 자료를 뽑는다. 빠진 값은 입문자, 8문항으로 둔다. 주제가 없을 때만 묻는다.
2. 작업 폴더를 `study-quiz-out/<주제-slug>/`로 정한다. 미리 만들지 않는다. researcher가 파일을 쓸 때 생긴다.
3. `html-visualizer:researcher`를 실행한다. 1번의 값과 작업 폴더의 절대 경로를 준다.
4. `node "<plugin-root>/skills/study-quiz/scripts/build.mjs" <작업 폴더>`를 실행한다. 오류가 나오면 출력을 그대로 researcher에게 돌려준다.
5. `html-visualizer:quiz-maker`를 실행한다. 학습자 수준, 문항 수, 작업 폴더의 절대 경로를 준다.
6. 4번 명령을 다시 실행한다. 오류는 quiz-maker에게 돌려준다. 통과하면 `index.html`이 생긴다.
7. `index.html` 경로, 섹션 수, 문항 수를 알린다. `research.json`의 `gaps`가 비어 있지 않으면 함께 알린다.

같은 단계가 세 번 실패하면 멈추고 마지막 오류를 보여준다. JSON을 직접 고쳐서 통과시키지 않는다.
