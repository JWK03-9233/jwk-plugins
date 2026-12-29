# YouTube Scripts

유튜브 URL을 주면 에이전트가 영상, 재생목록, 채널로 분류하고, 대화로 범위를 정한 뒤 자막을 `.txt` 파일로 저장합니다. 사용자 PC의 Claude Code에서 쓰세요. 클라우드 세션은 유튜브가 자막 요청을 차단합니다.

필요한 것: [uv](https://docs.astral.sh/uv/)

## 설치

```
/plugin install youtube-scripts@jwk-plugins
```

## 사용

- "이 채널에서 최근 50개만 자막 받아줘. 쇼츠는 빼고. https://www.youtube.com/@..."
- "이 파일에 있는 URL들 자막 모아줘."
- "Webshare 키 등록할래."

## 저장 위치

`~/youtube-scripts/`에 저장합니다. 환경 변수 `YOUTUBE_SCRIPTS_DIR`로 바꿀 수 있습니다.

| 경로 | 내용 |
|---|---|
| `scripts/<채널>/<제목> [영상 ID].<언어>.txt` | 자막 |
| `exports/<시각>.zip` | 한 번에 6개 이상이면 이번에 고른 자막과 `목록.txt`를 묶은 파일 |
| `index.jsonl` | 처리한 영상 기록. 다시 실행하면 이 영상들은 건너뜁니다. |
| `plans/` | URL 목록을 조회한 결과 |
| `.env` | Webshare 계정 정보 |

## Webshare 키

키는 채팅에 쓰지 말고 둘 중 한 곳에 저장합니다.

- **Claude 데스크톱 앱:** 환경 선택 메뉴에서 Local의 톱니바퀴를 눌러 `WEBSHARE_USERNAME`과 `WEBSHARE_PASSWORD`를 저장합니다. 암호화되어 저장되고, 새 세션부터 적용됩니다.
- **`.env` 파일:** "Webshare 키 등록할래"라고 말하면 PC에 입력 창이 뜹니다. 터미널에서도 쓸 수 있고, 암호화되지 않습니다.

예전 `.env`가 있으면 `~/youtube-scripts/.env`로 복사해도 됩니다. 키가 없으면 본인 IP로 받습니다. 프록시는 자막 요청에만 쓰고, 영상 목록은 본인 IP로 조회합니다.

"Residential" 상품이 필요합니다. "Proxy Server"와 "Static Residential"은 맞지 않습니다.

## 테스트

```
uv run --with youtube-transcript-api --with python-dotenv --with requests python -m unittest discover plugins/youtube-scripts/tests
```
