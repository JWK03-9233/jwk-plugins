---
name: youtube-scripts
description: 유튜브 영상, 재생목록, 채널 URL을 받아 분류하고, 대화로 범위를 확정한 뒤 자막을 PC에 txt 파일로 저장한다. "이 유튜브 자막 받아줘", "이 채널 스크립트 모아줘", 유튜브 URL 모음 전달, Webshare 키 등록·변경 요청에 사용한다.
---

# youtube-scripts

> On Antigravity, `<plugin-root>` is the folder that holds this skill's `skills/` folder. Write its absolute path in every command. Claude tool names below mean these Antigravity tools: `Read` `read_file`, `Write` `write_file`, `Edit` `edit_file`, `Bash` `run_command`, `Glob` `rg --files` through `run_command`, `WebSearch` `search_web`, `WebFetch` `search_web` or `curl` through `run_command`, `AskUserQuestion` `ask_question`. To start an agent this skill names, call `invoke_subagent` with the matching `TypeName` from `<subagents>`, put the absolute `<plugin-root>` in its `Prompt`, and omit `Model`.

모든 작업은 아래 스크립트로 한다. 이 문서에서 `YT`는 다음 명령이다.

```
uv run -q "<plugin-root>/skills/youtube-scripts/scripts/yt_scripts.py"
```

`uv`가 없으면 사용자에게 설치할지 묻는다. winget으로 설치한 직후에는 PATH가 갱신되지 않으므로 `uv.exe`의 전체 경로를 쓴다. 옵션은 `YT <명령> --help`로 확인한다.

## 컨텍스트 절약

에이전트는 명령 실행과 입출력 중개만 한다. 자막 파일은 읽거나 출력하거나 검색하지 않는다. 사용자가 요약, 번역, 내용 질문을 요청할 때만 읽는다. 파일 확인, 형식 변환, 재작성용 코드를 따로 만들지 않는다. 스크립트 소스도 읽지 않는다. `plans/`, `index.jsonl`, 자막 폴더의 파일 목록도 출력하지 않는다. 백그라운드 실행은 완료 알림을 기다리고, 중간에 출력을 확인하지 않는다.

클라우드 세션에서는 유튜브가 자막 요청을 차단하고 저장한 파일과 키도 사라진다. 사용자 PC의 세션에서 실행하라고 알린다.

## 수집

1. 사용자가 준 URL을 텍스트 파일에 적고 `YT list <파일>`을 실행한다. URL을 셸 인자로 넘기지 않는다.
2. 출처별 종류, 영상 수, 길이, 이미 처리한 수를 사용자에게 보여준다. `mixed`가 있으면 영상 하나인지 재생목록 전체인지 묻고 `--mixed`를 붙여 다시 실행한다. `ERROR`와 `unknown`도 알린다.
3. 범위를 정한다. 단일 영상만 있으면 묻지 않고 진행한다. 재생목록이나 채널이 있으면 전체, 최근 N개, 쇼츠·라이브 제외, 제목 조건 중 무엇으로 할지 묻는다.
4. 재생목록이나 채널이면 `YT fetch <plan> <필터> --dry-run`으로 받을 개수를 확인하고, 개수와 예상 시간(영상당 약 5초)을 알려 확답을 받는다. 단일 영상만 있으면 건너뛴다.
5. `YT fetch <plan> <필터>`를 실행한다. 20개가 넘으면 백그라운드로 실행한다. 언어는 지정하지 않으면 원본 음성 언어다. 사용자가 다른 언어를 요청하면 `--lang ko`처럼 붙인다.
6. `file:`로 출력된 파일을 열지 말고 그대로 사용자에게 띄운다. 파일 전달 도구(SendUserFile 등)가 있으면 그것을 쓰고, 없으면 경로를 알린다. 저장한 자막이 6개 이상이면 `file:`은 이번에 고른 영상을 묶은 zip 하나다. 압축을 풀거나 목록을 출력하지 않는다. 전달 도구가 파일 크기 때문에 실패하면 경로를 알린다. 상태별 개수를 알린다. `no_transcript`는 자막 없음, `unavailable`은 비공개·삭제·연령 제한이다.

`STOPPED`가 나오면 반복 실행하지 않고 이유를 알린다. 차단이면 몇 시간 뒤 같은 명령으로 이어받거나 Webshare 키를 등록하는 방법을 제시한다. 프록시 오류면 `YT check`로 확인하고 키를 다시 등록하게 한다.

한 파일로 합쳐 달라고 하면 `YT merge <plan> <출력 파일>`을 쓴다. 예전 `url_done.md`가 있으면 `YT import-done <파일>`로 중복 수집을 막는다.

## 키 등록

사용자가 Webshare 키의 등록이나 변경을 요청할 때만 한다.

먼저 키를 채팅에 쓰지 말라고 알리고, 두 방법 중 하나를 고르게 한다.

**데스크톱 앱에 저장.** 값이 PC에 암호화되어 저장된다. Claude 데스크톱 앱에서만 쓸 수 있다.

1. 환경 선택 메뉴의 Local(이 컴퓨터) 항목에 마우스를 올리고 톱니바퀴를 누르게 한다. 톱니바퀴가 없으면 `.env` 방법을 쓴다.
2. `WEBSHARE_USERNAME=값`과 `WEBSHARE_PASSWORD=값`을 한 줄씩 넣고 저장하게 한다.
3. 그 환경으로 새 세션을 열고 `YT check`를 실행하게 한다. 현재 세션에는 값이 적용되지 않는다.

**`.env`에 저장.** 터미널에서도 쓸 수 있지만 암호화되지 않는다. 두 곳에 모두 있으면 앱에 저장한 값을 쓴다.

1. PC에 입력 창이 뜨고, 값은 `~/youtube-scripts/.env`에만 저장된다고 설명한다.
2. `YT setup-key`를 제한 시간 600초로 실행한다. 창을 열 수 없다는 메시지가 나오면 `uv run` 뒤에 `--managed-python`을 붙여 한 번 더 실행한다. 시스템 Python에는 창을 띄우는 tkinter가 없을 수 있다. 창에 Webshare 대시보드의 Proxy Username과 Proxy Password를 넣게 한다.
3. 그래도 창을 열 수 없으면, 출력된 명령을 사용자가 자기 터미널에서 직접 실행하게 한다.
4. `YT check`로 연결을 확인하고 결과만 알린다.

- `.env`를 읽거나 출력하거나 검색하지 않는다. `env`, `printenv`처럼 환경 변수 값을 출력하는 명령도 쓰지 않는다. 키를 명령 인자, 다른 파일, 커밋, 메모리에 쓰지 않는다.
- 사용자가 키를 채팅에 붙여 넣었으면 따라 쓰지 않는다. 대화 기록에 남았으니 Webshare에서 비밀번호를 바꾸라고 권하고, 새 값을 위 방법으로 등록하게 한다.
- 플러그인 폴더와 저장소 안에는 실제 키를 두지 않는다.

## 주의

유튜브 약관은 허가 없는 자동 수집을 금지한다. 처음 대량으로 수집하거나 Webshare를 등록할 때 한 번 알린다. 자막 전문을 공개 저장소에 올리지 않는다.
