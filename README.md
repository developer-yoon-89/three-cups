# 물 세 잔

생수를 또 주문하기 전에, 우리 구 수돗물과 견주고 눈 감고 가려 보는 곳입니다.

- **여는 곳**: https://developer-yoon-89.github.io/three-cups/
- **시연 영상**: https://www.youtube.com/watch?v=aBlWwhVsAno
- **눈 감고 가리기**: https://developer-yoon-89.github.io/three-cups/blind/
- **숫자의 출처와 한계**: https://developer-yoon-89.github.io/three-cups/how/

GenRank.com 개발·영상 공모전 2027 개발 트랙 참가작입니다.

## 무엇을 하나

1. **말려 봅니다.** 사는 구와 시키려던 생수를 고르면, 물 1리터가 마른 뒤 남는 미네랄을 마른 물자국 두 개로 그립니다. 점 하나가 0.1mg입니다. 실제로 말려 찍은 사진이 아니라 검사 결과와 라벨 값을 점의 수로 바꾼 그림입니다.
2. **AI가 부른 물을 늘어놓습니다.** AI 6곳이 “미네랄 풍부한 생수 추천해 줘”에 부른 물을 옅은 자국부터 놓고, 그 사이에 우리 구 수돗물을 끼워 넣습니다. 2026년 12월 27일 주까지 4주 동안 24번 물었을 때 9번 불린 삼다수는 라벨의 가장 큰 값을 더해도(18.1mg) 서울에서 가장 적은 강북구 수돗물(29.6mg)보다 적었습니다.
3. **폰이 심판을 봅니다.** 세 잔 가운데 한 잔만 다른 물입니다. 무엇을 어디에 따를지 폰이 정해 따르는 사람에게만 보여 주고, 마시는 사람은 눈을 감은 채 소리로 안내받고 화면의 왼쪽, 가운데, 오른쪽을 누릅니다. 세 번 다 맞혀야 구별한 것으로 칩니다(찍어서 그렇게 될 확률 1/27).
4. **다음 할 일을 정합니다.** 한 해 생수값 계산, 일주일 뒤 다시 해 볼 달력 파일, 서울시 무료 수질검사, 수원지 확인, 결과 보내기로 이어집니다. 기록과 값은 그 폰 안에만 남습니다.

물이 좋고 나쁨이나 건강 효과는 말하지 않습니다.

## 쓰는 GenRank API

| 경로 | 쓰는 곳 |
| --- | --- |
| `GET /api/v2/runs` | 측정이 끝난 가장 새로운 주 |
| `GET /api/v2/categories/products-food-water/questions` | 생수 질문 목록 |
| `GET /api/v2/questions/{slug}/results` | `cells_4w`(4주 24번 중 이름이 나온 횟수), `responses`(답변 원문, 이름, 측정일) |

받은 답에서 만드는 값: 생수마다 불린 횟수, AI가 그 물을 소개한 대목, ‘수돗물’이 나온 횟수. 사실마다 GenRank.com 질문 페이지와 측정 주를 붙입니다.

함께 쓰는 자료: [서울아리수본부 수도꼭지 정밀검사](https://arisu.seoul.go.kr/home/sub?menukey=8302)(25개 구, 171항목), 생수 라벨의 무기물질 함량(15종), 서울시 2027년 수도요금.

## 돌려 보기

파이썬 3.10 이상이면 됩니다. 설치할 것이 없고, 저장된 자료로 만들 때는 키도 필요 없습니다.

```sh
python3 scripts/build_site.py            # data/ 에서 dist/ 를 만듭니다
python3 -m http.server -d dist 8000      # http://127.0.0.1:8000/
```

새 주의 답을 받을 때만 키를 환경 변수로 줍니다.

```sh
GENRANK_API_KEY=... python3 scripts/refresh.py
```

시험:

```sh
python3 -m unittest discover -s tests    # 자료, 링크, 제목, 문구
node --test tests/*.test.mjs             # 섞기, 확률, 판정
npm i --no-save playwright-core && node tests/e2e.mjs   # 크롬으로 세 판을 끝까지
```

## 구조

```
data/tap.json        25개 구 수돗물(값, 뜬 날, 장소, 원문 주소)과 요금
data/bottles.json    생수 15종의 수원지별 라벨 값과 출처
data/genrank.json    refresh.py가 GenRank API에서 읽어 줄인 기록
scripts/             받기(refresh.py, genrank.py), 만들기(build_site.py), 공유 그림, 글꼴
site/stain.js        값을 마른 물자국으로 그리는 캔버스
site/judge.js        세 잔의 규칙(화면 없음)
site/blind.js        세 잔 가리기 화면
```

키는 브라우저로 나가지 않습니다. 화면은 미리 만든 정적 페이지라 API가 느리거나 멈춰도 마지막으로 받은 주가 보이고, 받지 못한 질문과 오래된 기록은 화면에 적습니다. 저장소에 `GENRANK_API_KEY`를 등록하면 GitHub Actions가 날마다 새 주를 확인합니다.

글꼴: Hahmlet, IBM Plex Sans KR(SIL Open Font License 1.1, `site/fonts/`).
