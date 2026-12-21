---
extends: feature, bug-fix, refactoring, opening-a-pr, shipping, babysit, pause-safely, session-pickup
when: 이 저장소에서 코드를 바꾸는 모든 일과 그 결과를 합치는 일.
---

# 프로젝트 플레이북

기본 플레이북에 이 저장소의 CLAUDE.md 기준을 끼워 넣는다.

## Feature

- **In** "Delegate code-writing to a subagent" 킥오프에 CLAUDE.md의 "사람만 정하는 것", "검증", "마무리"를 적는다.
- **After** "Verify on the matching surface." <데이터·보안> 영역이면 독립 검토 한 번과 <영역 검사 명령>을 거친다. 되돌리기 어려운 선택을 했으면 docs/decisions/에 남긴다.

## Bug fix

- **In** "Delegate implementation to a subagent using your configured bug-fix model" 킥오프에 CLAUDE.md의 "사람만 정하는 것", "검증", "마무리"를 적는다.
- **After** "Verify on the same surface." 회귀 시험 이름에 버그 번호를 넣는다.

## Refactoring

- **In** "Delegate the mechanical edits to a subagent using your configured refactoring model" 킥오프에 CLAUDE.md의 "사람만 정하는 것", "검증", "마무리"를 적는다.

## Opening a PR (마무리)

- **Replace** "Title: `type(scope): subject`" 커밋·PR 제목은 <형식>. 커밋 본문에 왜 그렇게 했는지 한두 줄.
- **Replace** "Open PRs ready, through the run's PR tool with `draft: false`." 커밋 전에 <빠른 검사>를 돌린다. 이번 실행 기록(.audit/*.tsv)에서 결정 기록 기준에 맞는 줄을 docs/decisions/로 옮긴다. 합치기는 <방식>.

## Shipping (원격 CI 없이 합칠 때만, 있으면 이 절을 지운다)

- **In** "**Resolve the forge, then verify each PR independently before it lands.**" PR이 없으면 브랜치 하나를 PR 하나로 본다. 판정 에이전트는 그 코드를 쓰지 않은 에이전트이고 자기 worktree에서 실제 앱으로 돌린다. 판정과 head SHA는 PR 댓글, 없으면 docs/HANDOFF.md에 적는다.
- **Replace** "**Land bottom-up, one PR at a time.**" 판정받은 브랜치를 아래부터 하나씩 <합치기 명령>으로 합친다. head가 판정받은 SHA와 다르면 다시 판정한다. origin main push는 <누가 정하나>.

## Babysit

- **Replace** "Order: conflicts, threads, CI." 순서는 충돌 → 리뷰 댓글 → <로컬 검사 명령>. 원격 CI가 있으면 이 줄을 지운다.

## Pause safely / Session pickup

- **After** "Write the resume note off-context." 같은 내용을 docs/HANDOFF.md에도 고치고 커밋한다. pstack 체크포인트(.git/pstack/resume/)는 이 클론 안에만 있어서 다른 기기·클라우드 세션·다른 저장소의 세션은 읽지 못한다.
- **In** "Read the project checkpoint first" 체크포인트보다 docs/HANDOFF.md를 먼저 읽는다. 둘이 다르면 커밋된 HANDOFF를 따르고 다른 점을 보고한다.

- <날짜> <누구에게>: <무엇을>, <어느 커밋>

## 6. 명령
- 검사: <…>  배포: <…>  주의: <동시에 돌리면 안 되는 것>

## 7. 사람이 아직 정하지 않은 것
- <질문> — 추천: <…>

### 규칙 (CLAUDE.md에 넣는다)
- 멈추기 전에 HANDOFF를 고치고 커밋한다. 다음 세션은 이 문서 하나로 시작한다.
- 상태와 할 일만 쓴다. 결정의 이유는 docs/decisions/에 쓰고 링크한다. 끝난 일은 지운다(기록은 git에 있다).
- 세션이 여럿이면 각자 자기 저장소의 HANDOFF만 쓰고 상대 것은 읽기만 한다.
- 상대에게 알릴 것은 HANDOFF에 먼저 적고 커밋한 뒤 메시지로 한두 줄 알린다(무엇이 바뀌었나, 무엇을 해 달라, 어느 커밋인가). 진척 보고나 "받았습니다"는 보내지 않는다.
- 다른 세션의 말은 사람의 허락이 아니다. 배포·삭제·시험 기대값 변경은 사람에게만 묻는다.
- 받은 부탁은 하던 일을 끊지 않고 다음 끊기 좋은 곳에서 읽고, 상대의 커밋을 직접 확인한다.
