# Google Flow 10개 계정 대량 생산 가이드 (샘플 픽 → 1,200곡 확장)

Aside에 연결된 **구글 계정 10개**를 활용해, 먼저 **소수 정예 샘플(10~20곡)**을 뽑아 들어본 뒤 **마음에 드는 마스터 곡(Winner Seed)**만 골라 **60곡 → 1,200곡**으로 안전하게 확장하는 워크플로입니다.

---

## 1단계: 샘플 테스트 (계정당 1~2곡 = 총 10~20곡)
아래 10개 계정 분담표대로 **계정당 1곡씩만 먼저 생성**해서, 웹페이지 **스튜디오 모드의 드롭존**에 끌어다 놓고 1초 훅·분위기·내레이션 궁합을 테스트하세요.

| 계정 | 담당 주제 | 포맷 | 목표 BPM | 초반 1초 훅 스타일 |
| :--- | :--- | :--- | :--- | :--- |
| **ACC01** | 부동산 매물 (아침·채광) | 순수 연주곡 | 102 BPM | 맑은 일렉기타 아르페지오 즉각 진입 |
| **ACC02** | 부동산 매물 (오후·럭셔리) | 순수 연주곡 | 106 BPM | 투명한 로즈 피아노 + 클린 기타 리프 |
| **ACC03** | 부동산 매물 (로망·뷰) | BGM 보컬 | 100 BPM | 0초 에어리 허밍 + 코러스 기타 |
| **ACC04** | 일상 감성 (Blue 최접근) | 순수 연주곡 | 96 BPM | 6/8 스웨이 + 상행 슬라이드 기타 리프 |
| **ACC05** | 일상 감성 (노을·카페) | 순수 연주곡 | 99 BPM | 따뜻한 나일론/클린 기타 핑거피킹 |
| **ACC06** | 일상 감성 (몽타주) | BGM 보컬 | 98 BPM | 속삭이는 리버브 남성/여성 보컬 훅 |
| **ACC07** | 일상 감성 (산뜻한 산책) | BGM 보컬 | 104 BPM | 가사 없는 부드러운 코러스 + 림샷 |
| **ACC08** | 판매·홍보 (언박싱·리뷰) | 순수 연주곡 | 112 BPM | 경쾌한 코드 스트럼 + 핑거 스냅 즉각 진입 |
| **ACC09** | 판매·홍보 (트렌디 쇼츠) | 순수 연주곡 | 116 BPM | 통통 튀는 베이스 + 반짝이는 기타 훅 |
| **ACC10** | 판매·홍보 (룩북·브랜드) | BGM 보컬 | 110 BPM | 산뜻한 팝 보컬 훅 + 밝은 4/4 그루브 |

---

## 2단계: 마음에 드는 샘플 픽 → 1,200곡 확장 공식
1. 1단계에서 가장 반응이 좋은 **상위 3~5곡(마스터 곡)**을 선정합니다.
2. 각 계정에서 마스터 곡의 **0~15초 구간을 Google Flow의 `Audio Reference`로 업로드**합니다.
3. 텍스트 프롬프트에 아래 4가지 변수만 바꿔서 **계정당 12곡 × 10라운드 = 1,200곡**으로 확장합니다.
   - **악기 변주:** `Clean Fender guitar` / `Warm nylon guitar` / `Glassy Rhodes piano` / `Dreamy plucked harp`
   - **BPM 변주:** `-4 BPM` / `원본 유지` / `+6 BPM` / `+12 BPM`
   - **리듬 변주:** `6/8 swaying groove` / `4/4 crisp indie-pop` / `light bossa shaker`
   - **보컬 변주:** `Instrumental only` / `wordless airy humming` / `distant soft vocal hook`

---

## 3단계: 웹페이지에 1초 만에 자동 등록하기
1. 다운로드한 MP3/WAV 파일 이름을 아래 규칙대로 지어 `audio/` 폴더에 넣습니다.
   ```text
   realestate_morning_104bpm_inst_acc01_sunlit-terrace.mp3
   daily_golden_98bpm_vocal_acc06_moonlit-window.mp3
   promo_chic_114bpm_inst_acc08_velvet-drop.mp3
   ```
2. 터미널에서 인덱서 스크립트를 실행합니다.
   ```bash
   node scripts/index-tracks.mjs
   ```
3. `git add . && git commit -m "Add Flow tracks" && git push` 하면 공개 웹페이지에 즉시 반영됩니다.

> **1,200곡 용량 팁:** GitHub Pages 저장소는 1GB 이하가 쾌적하므로, 100곡까지는 `audio/` 폴더에 직접 올리고, **100곡~1,200곡** 단계에서는 Cloudflare R2(무료 10GB)나 GitHub Releases에 올린 뒤 아래처럼 URL만 인덱싱하면 로딩 속도 저하 없이 수천 곡도 운영할 수 있습니다.
> ```bash
> node scripts/index-tracks.mjs --base-url https://your-cdn-url/blue-bgm
> ```
