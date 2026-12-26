# web-swing-game

Three.js로 만든 3D 웹 스윙 프로토타입 **Skyline Swing**. 캡처의 도로 위 저공 스윙, 큰 상승 궤적, 후방 추적 구도를 참고했다. 도시는 실시간으로 반복 생성하고 캐릭터는 독자적으로 모델링했다.

## 플레이

- 왼쪽 화면을 누른 자리에서 드래그하면 조향한다. 위·아래로 밀어 추진력을 조절한다.
- 오른쪽 화면을 누르고 있으면 줄이 연결된다. 계속 누르면 다음 건물에 연결된다. 상승할 때 손을 떼면 줄이 풀리고 그 순간의 속도로 비행한다.
- 키보드는 WASD 또는 방향키와 Space로 조작한다. 시작 버튼을 누르면 행동 효과음과 바람 효과음이 Web Audio로 생성된다.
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
