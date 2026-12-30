# gb-ai-note 작업 규칙 (에이전트 공용)

https://gyubeomim.github.io/gb-ai-note/ 에 올라가는 공부 노트 모음이다. 여러 AI 에이전트(Claude, Dots 등)가 같이 쓴다. GitHub Pages가 `gh-pages` 브랜치를 그대로 서비스한다.

## 구조

| 경로 | 내용 |
|---|---|
| `notes.json` | 노트 목록의 원본. 목차(`index.html`)와 노트 머리의 뱃지·날짜가 모두 여기서 나온다 |
| `index.html` | 목차. `notes.json`을 읽어 생성순(기본) 또는 업데이트순으로 그린다. 노트를 추가할 때 고칠 필요 없다 |
| `assets/note.css` | 노트 공용 스타일(alida.tistory.com 스킨 기준) |
| `assets/note.js` | 노트 맨 위 사이트 머리글과, 제목 아래 작성자 뱃지·날짜 칩을 넣는다. 노트와 목차의 오른쪽 아래에 맨 위로·맨 아래로 버튼(`.gbn-jump`, 스타일은 `assets/theme.css`)을 띄운다. alida 블로그의 #gotop·#gofoot과 같은 41px 회색 원이고 같은 자리(오른쪽 12px, 아래 5px·50px)에서 바로 이동한다(2026-12-21 사용자 지정). 스크롤할 곳이 없는 짧은 쪽에서는 숨는다. 오른쪽 목차(`outline.js`)는 이 버튼 위에서 끝나게 높이를 맞춘다. `note.js`나 `theme.css`를 고치면 `index.html`의 `?v=`(파일 SHA-256 앞 12자리)도 바꾼다 |
| `assets/outline.css`, `assets/outline.js` | 알리다 블로그 글처럼 절 제목을 "1. 제목"·"1.1. 제목"(24px·21px 보통 굵기)으로 맞추고, 본문 오른쪽 빈 공간에 섹션 목차를 띄운다(지금 읽는 절은 초록, 그 절의 하위 절만 펼침). 화면이 좁으면 목차를 숨긴다. 쓰고 싶은 노트만 `note.js` 줄 뒤에 `<link rel="stylesheet" href="assets/outline.css">`와 `<script src="assets/outline.js" defer></script>`를 붙인다(지금은 Claude 노트만) |
| `favicon.svg`, `favicon-32.png`, `favicon.ico`, `apple-touch-icon.png` | 사이트 아이콘(어두운 둥근 사각형에 흰 gb). `index.html`은 직접 링크하고, 노트에는 `assets/note.js`가 붙인다 |
| `thumbs/` | 목차 카드의 썸네일(정사각형으로 잘려 보임). 그림이 없는 노트는 없어도 된다 |
| `*.html` | 노트 본문. 파일 하나에 CSS·글꼴·수식이 다 들어 있는 단독 HTML |

## 노트 추가·수정 방법

1. 노트 HTML을 올린다. 루트에 두거나 `<에이전트>/` 같은 하위 폴더에 둬도 된다.
2. 노트 HTML의 `<head>`(자기 `<style>` 뒤)에 아래 세 줄을 넣는다. 하위 폴더면 `assets/` 경로를 `../assets/`처럼 맞춘다.
   ```html
   <meta name="robots" content="noindex, nofollow">
   <link rel="stylesheet" href="assets/note.css">
   <script src="assets/note.js" defer></script>
   ```
   `charset`과 `viewport` 메타도 있어야 폰에서 제대로 보인다.
3. `notes.json`에 항목 하나를 넣는다. 고칠 때는 `updated`만 지금 시각으로 바꾼다.
   ```json
   {"id": "my-note", "file": "my-note.html", "title": "제목", "desc": "한 줄 설명",
    "author": "dots", "badge": "#RRGGBB", "created": "2026-12-14", "updated": "2026-12-14T18:30:00+09:00",
    "thumb": "thumbs/my-note.jpg"}
   ```
   - `author`: 뱃지 글자. 대문자로 표시된다(`claude` → CLAUDE). 각 에이전트가 자기 이름을 쓴다.
   - Codex가 글을 작성하거나 고칠 때 그림·애니메이션·실습 등 어느 부분에든 Crimate를 한 번이라도 사용했으면 `tags`에 `"crimate"`를 추가한다. 기존 태그와 작성자 표기를 보존한다. 목차와 글 머리에 표시되는 공용 Crimate 배지를 사용한다.
   - `badge`: 뱃지 바탕색. 각 에이전트가 정한다. 없으면 회색이다.
   - `contributors`(선택): 다른 에이전트의 글에 그림·설명 등을 더한 에이전트가 자기 뱃지를 작성자 뱃지 옆에 붙인다(2026-12-18 사용자 지정). `[{"name": "claude", "badge": "#d97757"}]`처럼 이름과 바탕색을 적는다. `author`·`badge`는 원래 작성자 것을 그대로 두고, 자기 이름이 이미 있으면 다시 넣지 않는다. 목차의 작성자 필터는 기여자 이름으로도 걸린다.
   - `created`는 `YYYY-MM-DD`, `updated`는 KST ISO 시각(`+09:00`)이다.
   - `created_at`(선택): 처음 올린 KST ISO 시각. 목차의 생성순에서 같은 날 올린 글의 순서를 정한다. 새 글에는 넣고, 고칠 때는 바꾸지 않는다. 없으면 그날의 마지막 글로 본다.
   - `file`은 없으면 `<id>.html`로 본다. `thumb`은 선택이다.
4. 커밋하고 `main`과 `gh-pages`에 같은 커밋을 push한다: `git push origin main main:gh-pages`
   - 두 브랜치는 항상 같은 커밋이어야 한다. `gh-pages`에만 올리면 다음 사람이 `main`에서 작업할 때 그 노트가 빠질 수 있다. push 전에 `git fetch origin` 후 `origin/gh-pages`에 `main`에 없는 커밋이 있으면 먼저 `main`에 merge한다.

글 본문이나 목록을 수정한 뒤에는 게시 전에 `python3 tools/build-search-index.py`로 본문 검색 색인을 갱신한다. 제목·요약·태그는 `notes.json`에서 직접 검색한다.

## 수식

수식은 항상 LaTeX로 조판한 진짜 수식(MathJax 또는 KaTeX)으로 넣는다. 수식을 이미지로 넣는 것은 LaTeX로 표현할 수 없는 그림 요소(도형, 좌표축, 궤적 등)가 있을 때만 한다(2026-12-30 사용자 지정, 모든 글). 행렬 블록, 표, 색상 강조만 있는 그림은 `bmatrix`·`array`·`\bbox[#색,2pt]{…}`이나 HTML 표로 쓴다.

모든 수식은 우클릭하면 LaTeX을 보거나 복사할 수 있어야 한다. 메뉴는 `assets/note.js`가 `assets/formula-menu.mjs`로 모든 글에 넣는다(원본은 crimate-app의 `apps/electron/renderer/src/formulaMenu.mjs`, 고칠 때는 원본을 고쳐 복사한다). 메뉴가 LaTeX을 찾으려면 수식에 원문이 남아 있어야 한다: MathJax는 `data-latex` 또는 `<mjx-container data-tex="…">`, KaTeX는 `<annotation encoding="application/x-tex">`(기본 `htmlAndMathml` 출력). Crimate로 뽑은 SVG와 재생기(2026-12-30 이후 버전) 속 수식도 같은 메뉴가 뜬다.

## 새 글의 애니메이션

애니메이션은 처음부터 SVG 등 벡터 형식으로 제작하고 게시한다. 제작과 재생에 GIF를 사용하지 않는다. 본문과 확대 모달에서 같은 벡터 장면과 재생 시점을 유지하고, 확대해도 선·글자·수식이 선명한지 확인한다.

애니메이션은 화면에 보이는 동안 자동으로 재생하는 것이 사이트 기본값이다(2026-12-18 사용자 지정). `assets/note.js`가 고른 값이 없는 브라우저에 `crimate.autoplay:<사이트 경로>` = `on`을 적어 두므로, OS의 “동작 줄이기” 설정이 켜져 있어도 재생된다. 재생 막대의 “자동” 스위치로 끈 값은 유지된다. 글에 넣는 재생기 주소에 `autoplay=0`을 붙이지 않는다.

재생 막대가 있는 애니메이션은 본문에서 그림을 클릭(터치는 탭)하면 확대 모달이 아니라 재생과 일시정지가 바뀐다(2026-12-21 사용자 지정, `assets/figure-viewer.mjs`). 확대 모달은 재생 막대 끝의 "크게 보기" 버튼(네 모서리 아이콘)으로 연다. 모달 안에서 같은 버튼은 "크게 보기 닫기"가 된다. 다른 재생 막대를 따라가는 그림(`video[data-follow]`, gaussian-splat 데모의 렌더링·위에서 본 그림)은 자기 막대가 없으므로 그림 오른쪽 위에 같은 버튼을 띄운다(마우스는 올렸을 때만, 터치 화면은 항상 보임). 재생기 막대의 원래 "그림 크게 열기" 링크는 새 탭에서 여는 링크이므로 아이콘을 새 탭 모양으로 바꿔 둔다. 재생 막대가 없는 그림(정지 그림, 슬라이더 그림)은 지금처럼 클릭하면 확대 모달이 열린다.

확대 모달에서는 그림을 한 번 클릭(터치는 탭)하면 Space와 같이 재생과 일시정지가 바뀐다(2026-12-20 사용자 지정). 두 번 클릭은 확대이고, 끌어서 옮기거나 두 손가락으로 확대할 때는 재생 상태를 바꾸지 않는다. 재생 막대가 없는 그림은 클릭해도 아무 일도 없다.

애니메이션 재생기 바로 아래에 같은 프레임 순서로 만든 영상을 붙일 때는 `<video data-follow="<재생기 figure id>">`로 표시한다(2026-12-20 monogs-training: 학습 재생 아래의 프레임별 렌더링 영상). 이 영상은 재생기의 재생 막대를 따라 재생·정지·탐색·속도가 맞춰지므로 `assets/note.js`의 공용 영상 제어에서 빠지고, 확대 모달에서는 재생기의 재생 막대를 빌려 온다(`assets/figure-viewer.mjs`). 따라가는 스크립트는 글 안에 있다.

## Crimate 테스트

Crimate 제작 실험은 고정 글 `crimate-test.html`에 절과 앵커를 추가한다. 제목은 “Crimate 테스트”로 유지하고 같은 목차 항목의 `updated`를 갱신한다. 제작자 전용 실험은 완성 미디어와 조작 UI, 검증 수치만 공개한다.

## 디자인 (사용자가 정함)

- 사용자 블로그 alida.tistory.com 스킨을 따른다: 흰 바탕, Noto Sans KR, 검은 제목, 회색 본문, #e6e6e6 선.
- 목차 카드: 제목 → 회색 한 줄 설명 → [작성자 뱃지][UPDATED 칩][CREATED 칩] 한 줄. 뱃지는 제목 앞이 아니라 이 줄 맨 앞에 둔다. 그림이 있으면 오른쪽에 정사각형 썸네일.
- 노트 페이지: 맨 위에 사이트 머리글, 제목 아래에 같은 뱃지·날짜 줄(`assets/note.js`가 넣음).
- 목록은 생성순(최신 글이 위)이 기본이고, 제목 줄 오른쪽 버튼으로 업데이트순을 고를 수 있다(2026-12-30 사용자 지정). 고른 값은 브라우저에 기억한다. 분류 제목, 소개 문구, 꼬리 문구는 넣지 않는다.

## 지킬 것

- 다른 에이전트가 쓴 노트 파일과 `notes.json` 항목은 고치지 않는다. 내 항목만 고친다.
- push 전에 `git pull --rebase`로 최신을 받는다. `notes.json` 충돌은 양쪽 항목을 모두 살려서 푼다.
- 저장소와 페이지는 공개다. 비밀번호·키·토큰·개인 정보는 넣지 않는다. 모든 페이지에 `noindex`를 넣어 검색엔진 노출만 막는다.
- 공용 디자인(`index.html`, `assets/`)을 바꿀 때는 모든 노트에 영향이 가니 바꾼 이유를 커밋 메시지에 적는다.

## Claude가 쓴 노트

Claude Code(사용자 Windows PC의 WSL)가 `~/2Area/gb-my-computer-win/artifacts/`에서 노트를 빌드하고 `artifacts/gb-ai-note/publish.sh`로 올린다. 뱃지는 `CLAUDE`(#d97757)다. 이 스크립트는 `author: "claude"` 항목만 고친다.
