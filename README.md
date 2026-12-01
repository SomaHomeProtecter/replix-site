# replix-site — replix.tv 공개 웹 표면

Replix의 정적 웹 표면. GitHub Pages로 `https://replix.tv`에 서빙된다(커스텀 도메인 = `CNAME` 파일, DNS = 가비아 A 레코드 4개).

| 경로 | 현재 | 계획 |
| --- | --- | --- |
| `/catalog/` | **작품 탐색 페이지(HP-124, 내부 명칭 catalog — 2026-09-07 '큐레이션'에서 개명, 옛 경로 `/curation/`은 폐기)** — 실제 시청·채팅 기록을 작품 → 회차 → 순간으로 펼치는 참조 카탈로그. 소스 = `catalog/app`(Vite+React), 산출물 = `docs/catalog/index.html` 한 장(빌드해서 커밋). 대상 API 는 `catalog/app/index.html` 의 `<meta name="api-base">` |
| `/` | 자리 지킴(워드마크) | **HP-87 랜딩 페이지**(소개·설치 CTA — 문구는 담당자 직접 작성 규칙). 작업본은 `docs/`에 있다 — 확정되면 아래 '배포 구조'대로 전환만 하면 된다 |
| `/invite` | **초대 링크 착지**(HP-186, PC 경로 HP-497) — `?w=<회차 id>&t=<초대 토큰>&p=<플랫폼>`. PC는 곧바로 넘기지 않고 2.5초 동안 익스텐션 가로채기를 기다린 뒤, 남아 있으면(미설치) 방 요약(운영 API `invite-preview`)과 [크롬에 추가]를 보여 준다 — 설치가 끝나면 익스텐션이 열린 이 탭을 이어 간다. 보조 링크로 `netflix.com/watch/<w>#replix-invite=<t>`(예전 이동 주소). 휴대폰은 PC 안내 + 링크 복사(HP-477) | **URL·파라미터 계약 불변** |
| `/together` | **디스코드 연결 착지**(HP-497) — `?p=<연결 토큰>`. 디스코드 봇이 `/같이보기` 실행자에게만 주는 링크이고 익스텐션이 가로챈다. 미설치 PC는 2.5초 뒤 [크롬에 추가], 휴대폰은 PC 안내 + 링크 복사, `p`가 없으면 잘못된 링크 안내. 검사 = `scripts/test-invite.mjs` | — |
| `/overlay` | **같이보기 타이머**(HP-757 방송 화면 오버레이 → HP-791 버전 넷) — `#t=<오버레이 토큰>[&v=corner\|bar\|clock\|chip][&fit=1][&poster=1][&env=dev]`. 스트리머 방의 방송인이 OBS 브라우저 소스로 띄우는 투명 배경 카드 — 코너 카드(기본, 권장 소스 480×200)·플레이어 바(1320×120)·큰 시계(480×360)·미니 칩(360×96). 카드 크기는 고정이다(HP-869) — 작품·회차·상태가 바뀌어도 폭·높이가 그대로이고, 방송 PC 글꼴이 넓어 한 줄이 넘칠 때만 그 줄의 글자를 줄인다. `fit=1` 이면 플레이어 바를 뺀 셋의 폭이 내용만큼 된다(익스텐션 방 설정 '크기 고정'을 끈 링크). `poster=1` 이면 큰 시계의 왼쪽에 작품 포스터를 함께 그린다(HP-925, 기본 끔 — 권장 소스 620×360. 포스터는 큰 시계에만 있고 다른 세 모양은 `poster=1` 이 있어도 종전과 같다). 포스터는 서버가 그때만 싣는 TMDB 포스터 경로를 `image.tmdb.org` 주소로 조립해 참조만 하고(이미지를 레포·서버에 두지 않는다), 포스터가 없는 작품은 종전 카드 그대로다. 글꼴은 숫자·영문 Source Sans 3, 한글 본고딕을 추려 `docs/overlay/fonts` 에 같이 싣는다(구글 글꼴 서버를 부르지 않는다 — `notes/overlay-fonts.md`). 치수는 소스 크기에 비례해(rem) OBS 에서 소스 크기를 바꾸면 선명하게 다시 그린다. 플랫폼·작품명·회차(S1 E3)·방장 위치·전체/남은 시간·상태(재생 중·멈춤·광고·회차 끝·시작 전)·진행 막대. 2초마다 공개 API `stream-overlay`를 묻고 그 사이는 초를 흘린다. 링크가 꺼졌으면 아무것도 그리지 않는다. 링크는 익스텐션 ⋯ 메뉴 '같이보기 타이머 URL 복사'(기본 버전)와 방 관리의 버전 목록이 만든다. 검사 = `scripts/test-overlay.mjs` | — |
| `/bye` | **HP-458 삭제 설문** — 익스텐션을 지우면 크롬이 여는 페이지(`chrome.runtime.setUninstallURL`). 사유 9개·후속 선택·한마디를 익명으로 운영 BE(`POST /api/v1/feedback`, `trigger=UNINSTALL`)에 보낸다. 규칙·서버 계약 = `docs/js/bye.js`, 검사 = `scripts/test-bye.mjs` | 계측(조회·제출)은 분석 동의 방식이 정해지면 붙인다 |

## 계약 (변경 금지)

- 초대 링크 형식: `https://replix.tv/invite?w=<watch id>&t=<토큰(base64url 43자)>&p=<플랫폼>[&s=<작품 id>]` — 이미 밖으로 공유되는 영구 표면. 정본 = Jira **HP-186 코멘트 11185** · **HP-87 코멘트 11191**. `p`는 HP-318(익스텐션 0.9.0)부터 실렸고, 2026-11-02 HP-749부터 필수다 — `p` 없는 링크(0.8.0 이하가 만든 것)의 방은 운영에 남아 있지 않아 '유효하지 않은 초대 링크'로 안내한다(익스텐션도 가로채지 않는다).
- 토큰은 넷플릭스 URL의 **해시(#)** 로만 나른다 — fragment는 서버·리퍼러로 전송되지 않는다.
- `/invite`는 `noindex` 유지, 토큰을 로그·분석 도구로 보내지 않는다. 토큰이 이 페이지 밖으로 나가는 곳은 OTT 이동 주소의 해시와 방 요약 조회(`GET https://api.replix.tv/api/v1/rooms/invite-preview?t=`, 공개, HP-497)뿐이다.
- 같이보기 타이머(오버레이) 링크 형식: `https://replix.tv/overlay#t=<오버레이 토큰(base64url 43자)>[&v=corner|bar|clock|chip][&fit=1][&poster=1][&env=dev]` — 익스텐션이 만들어 방송인이 OBS 에 넣는 주소라 **경로·해시 이름을 바꾸지 않는다**(HP-757). `v` 가 없거나 모르는 값이면 코너 카드(HP-791). `fit` 은 `1` 일 때만 폭이 내용만큼이고 없거나 다른 값이면 크기 고정이다(HP-869 — 그 전 익스텐션이 만든 링크에는 없다). 토큰은 해시로만 나르고(GitHub Pages 서버·리퍼러로 가지 않는다) 묻는 곳은 `GET https://api.replix.tv/api/v1/rooms/stream-overlay?t=`(공개)뿐이다. `poster` 는 큰 시계(`v=clock`)에서 `1` 일 때만 포스터를 켜고(HP-925) 없거나 다른 값·다른 모양이면 종전과 같다 — 켰을 때만 조회에 `&poster=1` 을 붙이고 TMDB 포스터 이미지(`image.tmdb.org`)를 부른다(끈 오버레이는 바깥 회사로 요청하지 않는다). `env=dev` 면 개발 서버(`api.replix-dev.site`)를 묻고 다른 값은 받지 않는다. `noindex`, 계측 없음. 초대 토큰과 따로라 이 토큰으로는 방에 들어갈 수 없다.
- 디스코드 연결 링크 형식: `https://replix.tv/together?p=<연결 토큰(base64url 43자, 30분, 1회용)>` — 디스코드 봇(Replix-be)이 만들고 익스텐션이 가로챈다(HP-497). `/together`도 `noindex`, 계측 없음이며 연결 토큰을 어디로도 보내지 않는다(있는지만 본다).
- 설치자는 익스텐션 background가 `replix.tv/invite`(HP-497부터 `/together`도) 진입을 가로채므로 이 페이지 도달 전에 처리된다 — 이 저장소는 **미설치자용 표면**이다. 그래서 두 페이지의 PC 경로는 2.5초를 기다린 뒤에야 설치 안내를 그린다.
- 삭제 설문 주소: `https://replix.tv/bye?v=<익스텐션 버전>&d=<설치 후 경과일>` — 설치된 익스텐션이 이 주소를 들고 있다가 삭제될 때 연다. 옛 버전 익스텐션도 계속 이 주소를 쓰므로 **경로·파라미터 이름을 바꾸지 않는다**(HP-458). 붙는 값은 비식별 둘뿐이다 — 기기·계정 식별값을 더하지 않는다(익명 설문이라는 약속).

## 배포 구조 (2026-08-06 결정 · 2026-09-20 미리보기 제거, HP-433)

**`replix.tv`는 실공개 상태다** — GitHub Pages 소스가 `main`/`/docs`이고, `main`에 push하면 그대로 나간다(순수 정적, 별도 빌드 없음 — **머지가 곧 배포**). 문구는 여전히 초안이다(담당자가 확정 전 override로 먼저 공개했다, `notes/docs.md` 참조).

| 무엇을 | 어떻게 | 브랜치 연결 |
| --- | --- | --- |
| 로컬 개발 | `docs/` 에서 작업, `python3 -m http.server`로 확인(`notes/docs.md`) | 없음 |
| 실제 배포 | GitHub Pages | `main` push → 자동 |

**팀 리뷰용 미리보기(`landing.replix-dev.site`)는 2026-09-20 없앴다(HP-433).** 2026-08-06에 "랜딩 문구 확정 전 팀이 먼저 본다"는 용도로 EKS dev에 nginx 컨테이너로 띄웠는데, `replix.tv`가 확정 전에 공개되면서 같은 `main`이 두 주소에 동시에 나가는 중복이 됐다. 머지 전 확인은 로컬(`python3 -m http.server`)로 하고, 운영 데이터를 건드리지 않는 시험은 `api.replix-dev.site`를 겨눠서 한다. 그때 쓰던 워크플로(`deploy-preview-on-main.yml`)·`scripts/deploy-dev.sh`·`Dockerfile`·`nginx.conf`, Replix-be `k8s/overlays/dev/landing.yaml`, ECR `replix-landing`, IAM 역할 `replix-site-gha-deploy`, 가비아 `landing` 레코드가 그 흔적이다 — 되살릴 일이 있으면 `git log`의 HP-433 이전 상태와 Confluence `[운영] 인프라 구성`을 본다.

**`replix.tv`가 부르는 API는 아직 dev(`api.replix-dev.site`)다.** 분리하지 않은 이유는 실제 prod 백엔드가 아직 없기 때문이다(운영 EC2 정지, `PROD_DEPLOY_ENABLED=false` — HP-215). prod 백엔드가 실제로 뜨면 그때 `docs/index.html`의 `api-base`를 환경별로 나누는 걸 다시 볼 것(백로그 **HP-280**).

이후로는 별도 승격·복사 단계가 없다 — `docs/`가 계속 유일한 작업 위치이자 배포 소스다.

**예외 = 작품 탐색(`/catalog/`).** 이 표면만 React 앱이라 소스는 `catalog/app`, 배포물은
`docs/catalog/index.html` 한 장이다(`vite-plugin-singlefile`). 고치면 `cd catalog/app && npm install && npm run preview:file`
로 다시 빌드해 산출물까지 함께 커밋한다 — 
커밋된 산출물이 곧 배포물이다(GitHub Pages는 빌드 단계가 없다). 작품 탐색이 부르는 API(`/contents`, `/episodes/{id}/moments`, `/also-watched`)는
Replix-be HP-390·391로 develop 에는 있고 **main(운영 `api.replix.tv`)에는 다음 릴리스 때 실린다** —
**그래서 2026-09-07부터 작품 탐색만 임시로 개발 서버(`api.replix-dev.site`)를 본다**(`catalog/app/index.html`
의 `api-base`, 조현빈 결정). 릴리스가 나가면 `api.replix.tv` 로 되돌린다.
