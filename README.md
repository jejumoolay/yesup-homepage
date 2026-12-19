# 디자인예숲 공식 홈페이지

영천·경북 지역 소상공인·농가·교회를 위한 홈페이지 제작·홍보 자동화 — **디자인예숲** 공식 홈페이지입니다.

- 공식 주소: https://yesup.co.kr/
- GitHub Pages 주소: https://jejumoolay.github.io/yesup-homepage/
- 도메인: `yesup.co.kr` (`CNAME` 파일에 `yesup.co.kr` 설정 · HTTPS 적용)

## 포트폴리오 연결 도메인

- 사천교회: https://4000.podo.ne.kr/
- 성경철강농자재: https://sk.podo.ne.kr/
- 시월의농부 소개 페이지: https://podo.ne.kr/ (앱 저장소: https://github.com/jejumoolay/october-farmer)

## 구성

- `index.html` — 1페이지 홈페이지 (HTML·CSS·JS 모두 이 파일 안에 있음)
- `images/portfolio-sacheon.jpg` — 사천교회 홈페이지 화면
- `images/portfolio-seonggyeong.jpg` — 성경철강농자재 홈페이지 화면
- `images/og-cover.jpg` — 카톡·SNS 공유용 미리보기 이미지
- `favicon.ico`, `images/favicon-32.png`, `images/favicon-64.png`, `images/apple-touch-icon.png` — 탭·홈 화면 아이콘 (원본 디자인예숲 나뭇잎 마크)
- `images/mark.png` — 원본 디자인예숲 나뭇잎 마크 (헤더용)
- `images/logo-white.png` — 원본 디자인예숲 로고, 어두운 배경용 (푸터)
- `images/logo-original.png` — 원본 디자인예숲 로고, 밝은 배경용

## 문의 폼

견적·상담 문의 폼은 서버 없이 동작합니다. 입력 내용을 정리해 **문자 앱(`sms:01047765789`)** 으로 넘기고,
본문 미리보기·`내용 복사`·`전화 걸기(tel:01047765789)` 버튼을 함께 보여 줍니다.
(iOS는 `&body=`, Android 등은 `?body=` 방식)

## 자주 고치는 곳

- 전화번호: `index.html` 안의 `01047765789`(링크·문자), `010-4776-5789`(표시 문구), 스크립트의 `var PHONE = '01047765789';`
- 이메일: `admin@leemulak.pe.kr`
- 가격·기간 문구: `#services` 섹션
