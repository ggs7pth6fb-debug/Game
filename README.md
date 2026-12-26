# web-swing-game

Three.js로 만든 3D 웹 스윙 프로토타입 **Skyline Swing**. 캡처의 도로 위 저공 스윙, 큰 상승 궤적, 후방 추적 구도를 참고했다. 도시는 실시간으로 반복 생성하고 캐릭터는 독자적으로 모델링했다.

## 플레이

기본 모드는 연속 스윙이다. 대로에서 발사를 길게 누르면 자동으로 다음 건물을 잡고 낮게 내려갔다가 상승한다. 발사를 떼면 그 순간의 속도로 비행한다. 오른쪽 상단의 연속 스윙 버튼으로 수동 조준으로 전환할 수 있다.

- 왼쪽 조이스틱을 살짝 밀면 걷고 65% 이상 밀면 뛴다. 지상에서 놓으면 정지한다. 점프 버튼으로 뛰어오른다.
- 화면을 드래그해 시점을 돌린다. 조이스틱을 위로 밀면 카메라가 바라보는 쪽으로 이동한다.
- 수동 조준에서 중앙 조준점이 초록색이면 95m 안에 줄을 붙일 수 있는 건물이 있다. 빨간색이면 발사할 수 없다.
- 발사를 길게 눌러 조준한 곳에 줄을 고정한다. 다른 손가락으로 시점을 돌리거나 조이스틱으로 추진한다. 상승할 때 발사를 떼면 관성으로 날아간다.
- 키보드는 WASD 또는 방향키로 이동하고 Space로 발사하며 J로 점프한다. 마우스 드래그로 조준한다.
- iPad Safari의 가로 화면을 권장한다. WebGL 2가 필요하다.

## 로컬 실행

Node.js 22.12 이상에서 실행한다.

```sh
npm ci
npm test
npm run dev
```

브라우저에서 `http://localhost:5173/Game/`을 연다. 배포 빌드는 `npm run build`로 생성한다.

## GitHub Pages

저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 지정한다. PR에서는 테스트와 빌드가 실행되고, `main`에 병합하면 GitHub Actions가 `dist`를 자동 배포한다. 배포 URL은 [ggs7pth6fb-debug.github.io/Game/](https://ggs7pth6fb-debug.github.io/Game/)이다.
