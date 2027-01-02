# 족찌 다산본점 · 무료 클라우드 DID (GitHub Pages)

매장 3대 화면(가운데 · 왼쪽 · 오른쪽)에 동영상 메뉴판을 띄우는 **비용 0원 클라우드 DID**입니다.
**A·B·C 3대 모두 매장 TV(1920×1080 · 16:9)에 좌우 여백 없이 꽉 차는 16:9 풀와이드**가 기본입니다 — 가운데 B는 대표메뉴+점심식사 v11 다크(점심 v11 화이트 · 대표메뉴 v10 다크·화이트 · v9 다크·밝은 버전도 있음), 왼쪽 A는 다크 10장, 오른쪽 C는 블랙&골드 고급형. 이전 4:3(1440×1080) 프리셋도 그대로 남아 있습니다.
GitHub Pages(공개 저장소, 무료)가 정적 파일을 24시간 송출하고, 매장 기기의 브라우저는 **60초마다 `config.json`** 을 확인해 바뀐 화면으로 부드럽게 전환합니다.

- 상호: 족찌 다산본점 · 경기 남양주시 다산지금로 124-15 1층 101호 · 031-564-0050
- 영업시간: 월~금 11:00–22:00 / 토 15:00–22:00 / 매주 일요일 휴무
- 공개 저장소: `kaikim0714/jjokji-did`
- 사용자: GitHub `@kaikim0714`

---

## 1. 매장 DID 접속 주소 (3대)

| 화면 | 주소 | 기본 프리셋 |
| --- | --- | --- |
| 허브(미리보기) | `https://kaikim0714.github.io/jjokji-did/` | – |
| 가운데 (센터) | `https://kaikim0714.github.io/jjokji-did/center.html` | `b_v11_lunch_dark_16x9` (16:9 풀와이드 다크 · 대표메뉴+점심식사) · 화이트는 `b_v11_lunch_bright_16x9` |
| 왼쪽 (사이드) | `https://kaikim0714.github.io/jjokji-did/left.html` | `a_dark_10slides_16x9` (16:9 풀와이드 다크 10장) |
| 오른쪽 (사이드) | `https://kaikim0714.github.io/jjokji-did/right.html` | `c_luxury_black_gold_16x9` (16:9 풀와이드 블랙&골드) |
| 설정 | `https://kaikim0714.github.io/jjokji-did/config.json` | – |

`player.html?screen=center|left|right` 처럼 `?screen=` 파라미터로도 같은 플레이어를 열 수 있습니다.

### 매장 DID 기기(넥스트페이먼츠)에서 여는 방법
1. 기기의 브라우저 주소창에 화면별 주소를 입력합니다.
2. **F11**(또는 화면 더블클릭)으로 전체화면. 마우스 커서는 2초 뒤 자동으로 숨겨집니다.
3. 소리 없이 자동 재생 · 자동 반복됩니다. 영상 비율은 `object-fit: contain`으로 유지됩니다 — A·B·C 16:9 화면은 16:9 TV에 좌우 검정 여백 없이 꽉 차고, 4:3 이전 영상은 좌우에 검정(`#000`) 여백이 생깁니다.
4. 그 주소를 브라우저 **즐겨찾기 / 시작 페이지**로 저장해 두면 재부팅 후에도 그대로 켜집니다.

---

## 2. 파일 구성

```
jjokji-did/
├── index.html        # 3대 미리보기 · 링크 허브 (현재 config 버전/업데이트 시각, 프리셋 목록, 사용법)
├── center.html       # 가운데 화면 전용 (초경량) — player.js 를 screen=center 로 실행
├── left.html         # 왼쪽 화면 전용
├── right.html        # 오른쪽 화면 전용
├── player.js         # 공용 플레이어 (폴링·페이드 전환·배너·오류 복구·커서 숨김·전체화면)
├── config.json       # 화면 구성 · 폴링 주기 · 하단 공지 배너 · 프리셋 정의
├── media/            # MP4 18종(16:9 8종 + 4:3 10종) + 미리보기 PNG 5종 · JPG 13종
└── README.md         # 이 문서
```

### media/ 목록 (30fps · H.264 · 오디오 없음 / 16:9 8종(가운데 B v11 다크·화이트 2종 · v10 다크·화이트 2종 · v9 2종 · 사이드 A·C)은 **1920×1080 · 16:9 · High · bt709**, 나머지는 1440×1080 · 4:3)

| 파일 | 용도 | 길이 | 크기 |
| --- | --- | --- | --- |
| `did_b_v11_lunch_dark_16x9.mp4` (+ `_poster.jpg`) | 가운데 · **B 대표메뉴+점심 v11 16:9 다크 (최종·기본)** — 세트·족발·보쌈 대표메뉴 + 하단 `점심식사 (~15:00)` 밴드(족발정식·보쌈정식 13,000 · 김치찌개·동태탕·알탕 10,000) | 10.1초 | 5.9MB |
| `did_b_v11_lunch_bright_16x9.mp4` (+ `_poster.jpg`) | 가운데 · **B 대표메뉴+점심 v11 16:9 화이트(밝은)** — 다크와 같은 구조·메뉴·가격, 밝은 아이보리 팔레트 | 10.1초 | 5.9MB |
| `did_b_v10_main_dark_16x9.mp4` (+ `_poster.jpg`) | 가운데 · B 대표메뉴 v10 16:9 다크 (이전) — 세트·족발·보쌈 대표메뉴만 | 10.1초 | 5.8MB |
| `did_b_v10_main_bright_16x9.mp4` (+ `_poster.jpg`) | 가운데 · B 대표메뉴 v10 16:9 화이트(이전) — 다크와 같은 구조·메뉴·가격, 밝은 아이보리 팔레트 | 10.1초 | 5.8MB |
| `b_v9_dark_16x9.mp4` (+ `.jpg`) | 가운데 · B 포토 매거진 v9 16:9 다크 (이전) | 10.1초 | 5.8MB |
| `b_v9_bright_16x9.mp4` (+ `.jpg`) | 가운데 · B 포토 매거진 v9 16:9 밝은 | 10.1초 | 5.7MB |
| `b_photo_mag_v9.mp4` (+ `.jpg`) | 가운데 · B 포토 매거진 v9 (최종) | 10.1초 | 1.9MB |
| `b_photo_mag_v9_dark.mp4` (+ `.jpg`) | 가운데 · B 포토 매거진 v9 다크 | 10.1초 | 1.9MB |
| `b_photo_mag_v8.mp4` (+ `.jpg`) | 가운데 · B 포토 매거진 v8 (이전) | 10.1초 | 1.9MB |
| `center_dark_glass.mp4` (+ `.png`) | 가운데 · 다크 글래스 동영상 메뉴판 | 13.2초 | 2.7MB |
| `center_bento_bright.mp4` (+ `.png`) | 가운데 · 모던 벤토 밝은 동영상 메뉴판 | 18.1초 | 2.2MB |
| `side_dark_glass.mp4` (+ `.png`) | 사이드 · 다크 글래스 저녁 무드 | 12.0초 | 6.5MB |
| `side_warm_hanji.mp4` (+ `.png`) | 사이드 · 따뜻한 한지 정성 무드 | 12.0초 | 6.2MB |
| `side_retro_promo.mp4` (+ `.png`) | 사이드 · 레트로 포장 프로모션 (4,000원 할인) | 12.0초 | 7.6MB |
| `a_dark_10slides_16x9.mp4` (+ `.jpg`) | 사이드 · **A 다크 10장 16:9 (최종·기본)** — 갓 삶은 족발~메뉴·영업안내 | 36.0초 | 18.1MB |
| `c_luxury_black_gold_16x9.mp4` (+ `.jpg`) | 사이드 · **C 블랙&골드 고급형 16:9 (최종·기본)** — 포장 4,000원 할인 | 12.0초 | 9.0MB |
| `a_dark_10slides.mp4` (+ `.jpg`) | 사이드 · A 다크 10장 4:3 (이전) | 36.0초 | 16.4MB |
| `c_luxury_black_gold.mp4` (+ `.jpg`) | 사이드 · C 블랙&골드 고급형 4:3 (이전) | 12.0초 | 8.4MB |

원본 소스:
- A DID 다크 10장(16:9 최종): `downloads/jjokji-did-a-dark-10slides-16x9-2027-01-02/` (`did_a_dark_10slides_16x9.mp4`, 포스터는 `slide_01.png`에서 변환) · 소스 HTML/스크립트 `work/did-a-dark-10slides-16x9/`
- C DID 블랙&골드(16:9 최종): `downloads/jjokji-did-c-luxury-16x9-2027-01-02/` (`did_c_luxury_16x9.mp4`, 포스터는 `did_c_luxury_16x9_preview.png`에서 변환) · 소스 HTML/스크립트 `work/did-c-luxury-16x9/`
- A DID 다크 10장(4:3 이전): `downloads/jjokji-did-a-dark-10slides-2027-01-01/` (`did_a_dark_10slides_4x3.mp4`)
- C DID 블랙&골드(4:3 이전): `downloads/jjokji-did-c-luxury-2027-01-01/` (`did_c_luxury_4x3.mp4`)
- 가운데 메뉴판(16:9 풀와이드 최종): `downloads/jjokji-menu-did-16x9-v11-2027-01-02/` (`did_b_v11_lunch_dark_16x9.mp4`, `did_b_v11_lunch_bright_16x9.mp4`, 포스터는 각 `*_poster.jpg`) · 소스 HTML/스크립트 `work/did-b-v11-lunch-16x9/`
- 가운데 메뉴판(16:9 대표메뉴 v10 이전): `downloads/jjokji-menu-did-16x9-v10-2027-01-02/` (`did_b_v10_main_dark_16x9.mp4`, `did_b_v10_main_bright_16x9.mp4`, 포스터는 각 `_preview.png`에서 변환) · 소스 HTML/스크립트 `work/did-b-v10-main-16x9/`
- 가운데 메뉴판(16:9 v9 이전): `downloads/jjokji-menu-did-16x9-2027-01-01/` (`did_b_v9_dark_16x9.mp4`, `did_b_v9_bright_16x9.mp4`) · 소스 HTML/스크립트 `work/menu-did-16x9/`
- 가운데 메뉴판(4:3 이전): `downloads/jjokji-menu-did-4x3-2027-01-01/` (`did_01_photo_mag_4x3_v9.mp4`, `did_01_photo_mag_4x3_v9_dark.mp4`, `did_01_photo_mag_4x3_v8.mp4`, `did_01_dark_glass_4x3.mp4`, `did_02_bento_bright_4x3.mp4`)
- 사이드 3종: `downloads/jjokji-did-side-proposals-2027-01-01/` (`side_proposal_01_dark_glass.mp4`, `side_proposal_02_warm_hanji.mp4`, `side_proposal_03_retro_promo.mp4`)
- 배포용 로컬 사본: `downloads/jjokji-did-cloud/`
- 작업 저장소(git): `work/jjokji-did-repo/`

---

## 3. 동작 방식 (`player.js`)

- **화면 구분**: `?screen=center|left|right` 또는 페이지의 `window.DID_SCREEN`.
- **재생**: `<video muted loop playsinline autoplay>` · `object-fit: contain` · 배경 `#000`.
- **60초 폴링**: `config.json?t=<timestamp>` (`cache: "no-store"`)을 `pollSeconds`(기본 60초)마다 확인.
  - `version` 이 바뀌거나 해당 화면의 `src`·`poster`·`fit`, 또는 `banner` 가 바뀌면 새 레이어를 만들어 **페이드 전환(0.6초)** 후 이전 레이어를 제거.
  - 버전이 바뀌면 `?v=<version>` 을 붙여 CDN 캐시를 우회하고 새 파일을 받습니다.
  - 확인에 실패하면(오프라인 등) **지금 화면을 그대로 유지** — 꺼지거나 검게 변하지 않음.
- **오류 복구**: 영상 로드 실패 시 포스터 이미지를 유지하고 3초 → 6초 → … 최대 15초 간격으로 자동 재시도. 첫 로드부터 실패해도 포스터가 바로 보입니다.
- **하단 공지 배너 (v17)**: `banner.enabled === true` 이고 `banner.text` 가 있을 때만 표시. 뷰포트 높이 기준 비율 — 높이 `14vh` · 글자 `10.2vh`(굵기 900) · 줄높이 `14vh` · 상단 골드 구분선 · 진한 배경(`rgba(0,0,0,.92)`)이고, `player.js` 가 화면 높이(`window.innerHeight`)에서 픽셀을 다시 계산해 직접 세팅하므로 1920×1080(151px·110px)과 1280×720(101px·73px) 등 TV 3대 해상도가 달라도 똑같은 비율로 보입니다. 문구는 오른쪽에서 왼쪽으로 흐르는 무한 티커 — CSS 애니메이션·`transform` 없이 `setInterval(33ms)` 로 `left` 픽셀을 직접 줄이며, 속도는 화면 폭 ÷ 12초(1920이면 160px/초)이고 문구 한 개 너비에 닿으면 0으로 되돌아갑니다. `style` 은 `dark` / `light` / `accent`, 글자색은 `color` 로 지정합니다.
- **커서·전체화면**: 마우스 2초 정지 시 커서 숨김, 화면 더블클릭으로 전체화면 토글.

---

## 4. 설정 바꾸기 — `config.json` 만 고치면 됩니다

`config.json` 의 `screens.center / left / right` 에서 원하는 프리셋을 지정하고 `version` 을 1 올린 뒤 커밋·푸시하면, 매장 화면이 **최대 60초 안에** 자동으로 페이드 전환됩니다.

```json
{
  "version": 2,
  "updatedAt": "2027-01-01T15:00:00+09:00",
  "pollSeconds": 60,
  "screens": {
    "center": { "preset": "center_bento_bright", "type": "video",
                "src": "media/center_bento_bright.mp4", "poster": "media/center_bento_bright.png", "fit": "contain" },
    "left":   { "preset": "side_warm_hanji", "type": "video",
                "src": "media/side_warm_hanji.mp4", "poster": "media/side_warm_hanji.png", "fit": "contain" },
    "right":  { "preset": "side_dark_glass", "type": "video",
                "src": "media/side_dark_glass.mp4", "poster": "media/side_dark_glass.png", "fit": "contain" }
  },
  "banner": { "enabled": true, "text": "오늘의 공지 — 포장 주문 4,000원 할인!", "style": "dark", "color": "white" }
}
```

### 프리셋 18종

| preset | 슬롯 | 설명 | 파일 |
| --- | --- | --- | --- |
| `b_v11_lunch_dark_16x9` | center | 가운데 · B 대표메뉴+점심 v11 16:9 다크 (최종·기본) | `media/did_b_v11_lunch_dark_16x9.mp4` |
| `b_v11_lunch_bright_16x9` | center | 가운데 · B 대표메뉴+점심 v11 16:9 화이트 | `media/did_b_v11_lunch_bright_16x9.mp4` |
| `b_v10_main_dark_16x9` | center | 가운데 · B 대표메뉴 v10 16:9 다크 (이전) | `media/did_b_v10_main_dark_16x9.mp4` |
| `b_v10_main_bright_16x9` | center | B DID v10 대표메뉴 (화이트 · 16:9 이전) | `media/did_b_v10_main_bright_16x9.mp4` |
| `b_v9_dark_16x9` | center | 가운데 · B 포토 매거진 v9 16:9 다크 (이전) | `media/b_v9_dark_16x9.mp4` |
| `b_v9_bright_16x9` | center | 가운데 · B 포토 매거진 v9 16:9 밝은 (풀와이드) | `media/b_v9_bright_16x9.mp4` |
| `b_photo_mag_v9` | center | 가운데 · B 포토 매거진 v9 4:3 (이전) | `media/b_photo_mag_v9.mp4` |
| `b_photo_mag_v9_dark` | center | 가운데 · B 포토 매거진 v9 다크 4:3 (이전) | `media/b_photo_mag_v9_dark.mp4` |
| `b_photo_mag_v8` | center | 가운데 · B 포토 매거진 v8 (이전·4:3) | `media/b_photo_mag_v8.mp4` |
| `center_dark_glass` | center | 가운데 · 다크 글래스 동영상 메뉴판 | `media/center_dark_glass.mp4` |
| `center_bento_bright` | center | 가운데 · 모던 벤토 밝은 동영상 메뉴판 | `media/center_bento_bright.mp4` |
| `side_dark_glass` | side | 사이드 · 다크 글래스 저녁 무드 | `media/side_dark_glass.mp4` |
| `side_warm_hanji` | side | 사이드 · 따뜻한 한지 정성 무드 | `media/side_warm_hanji.mp4` |
| `side_retro_promo` | side | 사이드 · 레트로 포장 프로모션 (4,000원 할인) | `media/side_retro_promo.mp4` |
| `a_dark_10slides_16x9` | side | 사이드 · A 다크 10장 16:9 (최종·기본) — 갓 삶은 족발~메뉴·영업안내 | `media/a_dark_10slides_16x9.mp4` |
| `c_luxury_black_gold_16x9` | side | 사이드 · C 블랙&골드 고급형 16:9 (최종·기본) — 포장 4,000원 할인 | `media/c_luxury_black_gold_16x9.mp4` |
| `a_dark_10slides` | side | 사이드 · A 다크 10장 4:3 (이전) | `media/a_dark_10slides.mp4` |
| `c_luxury_black_gold` | side | 사이드 · C 블랙&골드 고급형 4:3 (이전) | `media/c_luxury_black_gold.mp4` |

- `fit`: `contain`(기본, 전체 보임) · `cover`(가득 채움, 가장자리 잘림)
- `pollSeconds`: 기본 60초 (최소 15초)
- `banner.style`: `dark` · `light` · `accent`
- `banner.color`: 글자색 — `white` `#FFFFFF`(기본, 색 미지정 시 흰색) · `gold` `#F0C674` · `yellow` `#FFE14D` · `red` `#FF5A5A` · `green` `#7CFF8B`, 또는 `#RRGGBB` 헥스 코드 직접 지정
- 새 영상을 추가하려면 `media/` 에 mp4·png 를 넣고 `presets` 와 `screens` 에 항목을 추가합니다.

### 변경 반영 순서
```bash
cd work/jjokji-did-repo
# config.json 수정 (version +1, updatedAt 갱신)
git add config.json && git commit -m "config: 가운데 화면을 center_bento_bright 로 변경 (v2)" && git push
# GitHub Pages 반영(보통 수십 초) 후 매장 기기는 60초 안에 자동 전환
```

---

## 5. 배포 정보

- 저장소: `kaikim0714/jjokji-did` (Public)
- 브랜치: `main` / 루트(`/`)를 GitHub Pages 소스로 사용
- 배포: GitHub Pages 정적 호스팅(무료). 빌드 과정 없음.
- 민감정보 없음: 상호·영업시간·휴무·주소·가게 전화(031-564-0050)·공개 메뉴/프로모션 영상만 포함. API 토큰·비밀번호·개인 연락처·매출 데이터·내부 메모는 넣지 않습니다.
