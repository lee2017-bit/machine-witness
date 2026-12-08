# 로봇 연동·촬영 실행 가이드 (집 PC, 12월 초)

목표: TurtleBot3가 "사람(또는 골판지 벽)" 앞에서 멈추면, 몇 초 안에 Jira의 Machine Witness 평면도 B7 구역에 점이 깜빡이는 장면을 찍는다.

로봇 쪽 코드는 표준 라이브러리만 쓰는 Python 파일 2개(`tools/robot_bridge/nmr_core.py`, `nmr_bridge.py`)이고, TwinPulse 코드와는 독립적이다.

## 0. 준비물 체크
- [ ] TurtleBot3 Burger, 배터리 충전, 로봇 PC(라즈베리파이)와 같은 네트워크에 있는 노트북/PC
- [ ] ROS 2(Humble 등)와 TurtleBot3 bringup이 평소처럼 동작 (`ros2 topic list`에 `/scan`, `/odom`, `/cmd_vel`가 보임)
- [ ] PC 시계가 정확할 것 (Windows: 설정 → 시간 → 지금 동기화). 서명 유효 시간이 5분이라 시계가 틀리면 401이 난다.
- [ ] 골판지로 만든 "랙 코너" 세트, 휴대폰 삼각대
- [ ] 브라우저에 데모 사이트 Machine Witness 화면 열어 두기

## 1. 저장소 받기 (PC)
```bash
git clone https://github.com/lee2017-bit/machine-witness.git
cd machine-witness/tools/robot_bridge
python3 -m unittest -v test_nmr_core   # 4개 통과 확인 (Node.js가 없으면 서명 비교 테스트만 실패할 수 있음)
```

## 2. 수신 주소와 서명 키 가져오기
1. 데모 사이트 Machine Witness → **Setup** 탭 → **Connect machines** 카드
2. **Ingest URL**을 복사하고, **Reveal**을 눌러 **Signing secret**을 복사
3. 로봇 브리지를 돌릴 터미널에서:
```bash
export NMR_URL='여기에 Ingest URL'
export NMR_SECRET='여기에 Signing secret'
```
> 키는 채팅·문서·영상에 노출하지 말 것. 촬영 후 Setup에서 **Rotate secret**으로 바꿔도 된다.

## 3. 로봇 없이 먼저 전송 테스트
```bash
cd ~/machine-witness
python3 tools/send_events.py --zone B7        # "1/1 HTTP 202"가 나오면 성공
```
레이더 화면에서 B7에 새 점이 깜빡이면 OK. 401이면 키/시계, 400이면 형식 문제.

## 4. 로봇 브리지 실행
로봇 출발 위치를 평면도의 B7 코너 근처로 정한다. 평면도에서 B7 구역은 x 32–40 m, y 14–22 m이다. 로봇의 출발점(odom 원점)을 (36, 18)에 두면 거실에서 몇 미터를 움직여도 B7 안에 찍힌다.

```bash
# 터미널 A: 평소처럼 bringup (로봇 PC)
ros2 launch turtlebot3_bringup robot.launch.py

# 터미널 B: 브리지 (같은 ROS_DOMAIN_ID)
cd ~/machine-witness/tools/robot_bridge
python3 nmr_bridge.py --device TB3-01 --offset 36 18 --stop-distance 0.35 --enforce-stop

# 터미널 C: 수동 주행
ros2 run turtlebot3_teleop teleop_keyboard
```
- **ROS 2 Jazzy처럼 속도 메시지가 `TwistStamped`이면** `--twist-stamped`를 붙인다. 속도 토픽 이름이 다르면(예: TwinPulse의 `guarded_cmd_vel`) `--cmd-topic guarded_cmd_vel`로 지정한다. 확인: `ros2 topic info /cmd_vel`
- 기본은 관찰 전용이다. `--enforce-stop`을 붙이면 전방 35 cm 안에 무언가 들어올 때 정지 명령(속도 0)을 한 번 보낸다. 안전 기능이 아니라 데모용이니 반드시 낮은 속도로 주행한다.
- 이벤트가 나가면 터미널 B에 `protective stop at {...}`과 `sent ... -> HTTP 202`가 찍힌다.

## 5. 촬영 순서 (docs/VIDEO_SCRIPT.md의 0:15–0:40 장면)
1. 촬영 2시간 이내에 Setup → **Install demo site**를 누르고, **Run hotspot scan**은 아직 누르지 않는다.
2. 화면 왼쪽은 휴대폰 영상(로봇), 오른쪽은 레이더 화면으로 녹화한다(OBS 등).
3. 로봇을 코너 쪽으로 천천히 전진 → 사람이 코너에서 나오거나 손을 내밀면 정지 → 2~3초 안에 B7에 점이 깜빡임.
4. **실패에 대비해 먼저** 상단 **Simulate shift**로 같은 장면을 한 번 찍어 둔다(로봇 없는 대체 장면).
5. 그다음 스크립트 순서대로 스캔 → 이슈 → Rovo 장면을 찍는다.

## 문제 해결
| 증상 | 확인할 것 |
|---|---|
| `HTTP 401` | `NMR_SECRET` 복사 오류, PC 시계 오차(5분 이상), Rotate 후 이전 키 사용 |
| `HTTP 400` | 위치가 평면도 밖. `--offset` 값과 로봇 이동 거리 확인 |
| 브리지가 아무것도 안 찍음 | `ros2 topic echo /scan`, `/cmd_vel`가 나오는지. teleop이 `/cmd_vel`로 보내는지. 로봇이 전진(`linear.x > 0.02`) 중이어야 감지 |
| 한 번만 찍히고 다시 안 찍힘 | 정상이다. 전방이 60 cm 이상 비워져야 다시 감지 준비가 된다 |
| 레이더에 점이 늦게 뜸 | 실시간 연결이 끊기면 10초마다 새로 고친다. 화면을 새로 고침 |
