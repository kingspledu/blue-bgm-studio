# Blue BGM Studio 🎵

**Yung Kai – 〈Blue〉**의 몽환적이고 세련된 로맨틱 사운드 DNA를 기반으로, **1년 365일 구독자가 질리지 않는 유튜브·쇼츠용 1초 후킹 BGM**을 감상하고 AI로 자유롭게 믹싱·추출할 수 있는 공개 웹 스튜디오입니다.

## 주요 기능
- **🎧 구독자 감상 모드:** 365일 고유 시드 자동 추천, **랜덤 재생(Shuffle)**, **백그라운드 재생(Media Session API)**, 주제·분위기·BPM·보컬 필터
- **📥 오프라인(무인터넷) 구간 재생 & WAV 다운로드:** PWA(Service Worker + IndexedDB)를 통해 쇼츠(15초)·릴스(30초)·커스텀 구간만 골라 기기에 오프라인 저장하거나 고음질 WAV로 즉시 내려받기
- **🎛️ 스튜디오 & 실시간 AI 믹서:** BPM/속도, 리버브 공간감, 6개 스템 볼륨(기타·로즈피아노·패드·베이스·드럼·보컬), **🎙️ 내레이션 보호 EQ(말소리 대역 비우기)**, 로컬 MP3/WAV 드래그&드롭 테스트
- **🤖 안티그래비티(Antigravity) 영상편집 워크플로 연동:**
  - URL 파라미터 제어: `?theme=realestate&mood=morning&bpm=106&duration=15&duck=1&mode=studio`
  - 전역 JS API:
    ```js
    await window.BlueBGM.selectByFilter({ theme: 'promo', bpm: 112, duration: 15, voiceoverDuck: true });
    await window.BlueBGM.downloadWavSegment(0, 15, 'promo_hook_15s.wav');
    ```
- **🚀 1,200곡 이상 대량 확장 지원:** Google Flow(10개 계정)로 생성한 음원을 `audio/`에 넣고 `node scripts/index-tracks.mjs` 실행 시 `data/tracks.json` 자동 갱신 ([10계정 배치 가이드](./docs/10-ACCOUNTS-FLOW-BATCH.md))
