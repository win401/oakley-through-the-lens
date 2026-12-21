# Oakley / Through the Lens

라이더의 시야를 중심으로 만든 비공식 개인 브랜드 웹 콘셉트입니다. Oakley의 의뢰나 공식 사이트가 아닙니다.

[사이트 보기](https://oakley-through-the-lens.vercel.app/) · [포트폴리오 상세](https://sungwoo-pf-n.vercel.app/projects/oakley)

- **Ride:** 스크롤에 맞춰 Three.js 카메라가 터널에서 산악 도로까지 36m를 달립니다. 터널, 노면, 가드레일과 암벽은 3D로 만들고, 산맥은 파노라마, 손과 핸들은 사진 레이어로 구성했습니다.
- **[Lens Study](http://127.0.0.1:3122/#lens):** 산악 도로, 숲길, 도심에서 같은 사진의 색과 대비를 비교합니다. 마우스, 터치, 방향키로 조절한 비교선은 장면을 바꿔도 유지됩니다. 실제 렌즈의 광학 특성을 재현한 것은 아닙니다.
- **[Sprint에서 3D로](http://127.0.0.1:3122/#transition):** 라이더 사진에서 렌즈 위아래 윤곽을 따라 좌표를 잡고, 화면 비율에 따라 잘리는 영역까지 계산해 3D 렌즈와 포갰습니다. 얼굴이 어두워져도 렌즈 속 도로는 남아 있다가 스크롤에 따라 곡면의 산악 반사로 바뀝니다.
- **[Product Study](http://127.0.0.1:3122/#eyewear):** 스패라가 회전하면서 프레임, 미러 렌즈, 코받침으로 분리됩니다. 각 부품을 가까이 보여준 뒤 다시 결합합니다. 버튼으로 장면을 선택하고 드래그나 좌우 방향키로 회전할 수 있습니다. 자체 제작한 콘셉트 모델로, 실제 제품의 설계도나 분해 방법을 재현하지 않습니다.
- **효과음:** 사용자가 켜면 Web Audio로 주행 바람, 터널 잔향, 타이어와 체인, 부품 결합음을 합성합니다. 탭을 벗어나면 꺼집니다.
- 모션을 줄이면 주행과 스프린트는 정지 화면으로 바뀌고 제품은 버튼으로 상태를 전환합니다. 렌즈 비교는 그대로 사용할 수 있습니다. WebGL을 사용할 수 없으면 주행과 제품 장면은 사진으로 대체합니다.

## 실행

```sh
npm ci
npm run dev
npm run build
```

로컬 주소: http://127.0.0.1:3122/

React, TypeScript, Three.js, Vite로 구성했으며 별도 API는 사용하지 않습니다. 브랜드와 모델은 [Oakley Sphaera 공식 제품 정보](https://www.oakley.com/en-us/product/W0OO9403?variant=888392619181)를 참고했습니다. 생성 이미지는 콘셉트 연출용으로 실제 제품의 세부 형태와 다를 수 있습니다.

## 화면용 글꼴

`public/ride/PretendardPage.woff2`는 원본 가변 글꼴에서 이 페이지의 글자만 추린 파일입니다. 문구를 변경했다면 프로젝트 루트에서 FontTools와 Brotli가 설치된 환경으로 다시 생성합니다.

```sh
rg --no-filename -o '[^\x00-\x7F]' src index.html -g '*.{ts,tsx,css,html}' | pyftsubset public/ride/PretendardVariable.woff2 --text-file=/dev/stdin --unicodes=0020-007E,00A0-00FF,2000-206F --flavor=woff2 --layout-features='*' --name-IDs='*' --output-file=public/ride/PretendardPage.woff2
```
