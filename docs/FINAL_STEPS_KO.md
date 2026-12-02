# 출국 전 마무리 순서 (12/2 수 ~ 12/6 일)

**목표:** 일요일(12/6)까지 Devpost 제출을 끝냅니다. 마감은 12/23 05:00 KST이고, 제출 후에도 마감 전까지는 수정할 수 있습니다.

**이미 끝난 것 (Claude):**
- 화면 수정 2가지를 세 곳 모두에 재배포했습니다: 심사용 앱(development, production), Marketplace용 앱(production).
- 하인리히 도입부와 "왜 Jira인가" 문구를 대본과 제출 글에 넣었습니다.
- AI 음성 내레이션이 들어간 영상 틀(2분 24초)을 만들었습니다.
- Marketplace 이미지를 새로 만들었습니다.
- Devpost 입력 항목을 `docs/DEVPOST_FORM.md`에 정리했습니다.

남은 일은 Claude가 대신할 수 없는 것뿐입니다. 본인 계정이 필요하거나, 본인 화면이나 로봇을 찍어야 하는 일입니다.

---

## 오늘 밤 (약 1시간, PC)

### 1. Devpost 참가 등록 확인 (2분)
1. https://codegeist2026.devpost.com 에 로그인합니다.
2. 오른쪽 위가 **Join hackathon**이면 누르고, 이미 참가 중이면 넘어갑니다.

### 2. Marketplace 게시 신청 (30분)
- 순서는 https://github.com/lee2017-bit/near-miss-radar/blob/main/docs/MARKETPLACE_SUBMIT_GUIDE_KO.md 를 따르세요.
- 이미지는 오늘 채팅으로 다시 보내 드리는 새 파일을 쓰세요. 표시 색이 바뀌었습니다.
- 앱은 ID가 **0c80765f**로 시작하는 것을 고르세요.
- 끝나면 목록 링크나 리뷰 티켓 링크를 보내 주세요.

### 3. Jira 화면 녹화 (준비 5분 + 녹화 5분)

**준비**
1. Atlassian 언어를 영어로 바꿉니다.
   - https://id.atlassian.com/manage-profile/account-preferences → **Language** → **English (US)**
   - 촬영이 끝나면 한국어로 되돌리면 됩니다.
2. 데모 사이트의 레이더 화면을 엽니다.
   - https://one-atlas-gyfl.atlassian.net/jira/software/projects/SAFE/apps/e49ff9dc-a7eb-470d-9114-aaf14692d3d1/036ece6b-5ac7-4896-89a0-e367b314b2e6
   - 이 주소가 안 열리면 SAFE 스페이스 상단 탭(또는 **More**)에서 **Near-Miss Radar**를 누르세요.
3. **Setup** 탭에서 **Install demo site**를 누르고 20초 기다립니다.
   - 데모 데이터를 새로 만드는 단계입니다.
   - 이 단계 다음부터 녹화 시작 전까지 **Run hotspot scan**은 누르지 마세요.
4. Chrome을 전체 화면으로 하고(F11), 확대를 110%로 맞춥니다(Ctrl 누른 채 +). 다른 탭과 알림은 닫으세요.
5. 녹화 도구
   - Windows: Win+Alt+R (Xbox Game Bar, 현재 창 녹화)
   - Mac: Cmd+Shift+5 → 전체 화면 기록
   - 마이크는 끕니다.

**녹화 (한 번에 쭉, 동작 사이마다 3초씩 멈추기)**
1. **Radar** 탭에서 B7 구역 위에 마우스를 5초 올려 둡니다.
2. **Simulate shift**를 누르고 15초 기다린 뒤 **Stop shift simulation**을 누릅니다.
3. **Run hotspot scan**을 누르고 결과 배너가 보이게 5초 기다립니다.
4. 배너에 나온 새 B7 작업 항목(SAFE-숫자)을 엽니다.
   - 오른쪽 **Near-miss evidence** 패널이 보이게 하고 10초 둡니다.
   - 패널이 안 보이면 작업 항목 화면의 앱 아이콘이나 **Apps** 메뉴에서 여세요.
5. 패널의 입력칸에 `Installed a convex mirror and a stop line at the corner`를 입력하고 **Record and start 14-day check**를 누릅니다. 5초 둡니다.
6. 레이더 화면으로 돌아가 **Hotspots** 탭을 엽니다. A1과 C2 카드 위로 천천히 마우스를 움직이며 10초 둡니다.
7. **Ask Safety Brief**를 누릅니다.
   - Rovo 창이 열리면 질문을 보내고, 답이 끝날 때까지 기다립니다.
   - 답을 천천히 스크롤합니다.
8. 녹화를 멈춥니다.

### 4. 휴대폰으로 작업자 보고 녹화 (5분, 3번이 끝난 뒤)

순서가 중요합니다. 3번보다 먼저 하면 레이더 숫자(B7: 기계 15, 사람 1)가 대본과 달라집니다.

1. 휴대폰 화면 녹화를 켭니다(iPhone: 제어 센터 → 화면 기록).
2. 시크릿 창에서 이 주소를 엽니다. 로그인하지 않은 상태여야 합니다.
   - https://one-atlas-gyfl.atlassian.net/servicedesk/customer/portal/5/create/320?zone=B7
3. 도면에서 B7이 선택된 것을 보여 주고, **Very close**를 고른 뒤 제출합니다.
4. 녹화를 멈춥니다.

### 5. 파일 보내기
- 3번과 4번의 녹화 파일을 이 채팅에 첨부해 주세요.
- 용량 때문에 안 올라가면 Google Drive에 올려 **링크가 있는 모든 사용자**로 공유하고 링크를 보내 주세요.
- 받는 대로 제가 영상에 넣습니다.

---

## 목~토: 로봇 (1~2시간, 집 PC)

1. `docs/ROBOT_RUNBOOK_KO.md` 1~4단계로 연결을 테스트하고, 터미널 출력을 보내 주세요.
2. 연결되면 촬영합니다. 두 화면을 동시에 녹화하세요.
   - 휴대폰: 로봇이 판지로 만든 랙 코너로 가다가 사람이 나오면 멈추는 장면 (10~20초)
   - PC: 같은 시간의 레이더 화면. B7에 새 점이 깜빡이는 장면
3. 두 파일을 보내 주세요.
4. **로봇이 끝내 안 되면** "로봇 안 됨"이라고만 알려 주세요. 대본에 적어 둔 대체안(레이더 시뮬레이션 화면)으로 마무리합니다.

---

## 토~일: 마무리 (약 1시간)

1. **최종 영상 받기:** 파일을 보내 주시면 1시간 안에 최종 영상을 드립니다.
2. **YouTube 업로드 (10분):** 제목과 설명은 `docs/video/YOUTUBE.md`에 있습니다. 반드시 **공개**로 올려 주세요.
3. **근로계약서 확인:** 겸업과 직무발명(IP) 조항을 확인하세요. 제출물은 본인 단독 소유여야 합니다.
4. **코드 저장소 공개 (2분)**
   - https://github.com/lee2017-bit/near-miss-radar/settings 를 엽니다.
   - 맨 아래 **Danger Zone** → **Change visibility** → **Make public** 순서로 누르고 확인합니다.
5. **"What I learned" 고쳐 쓰기:** `docs/SUBMISSION_DRAFT.md`의 해당 절을 본인 말로 2~3줄 고쳐 주세요. 한국어로 주시면 제가 영어로 다듬습니다.
6. **Devpost 제출 (30분)**
   - 칸마다 넣을 내용은 `docs/DEVPOST_FORM.md`에 있습니다.
   - 영상 링크, 설치 링크, Marketplace 링크를 넣고 **Submit**을 누릅니다.
7. **Jira 언어 되돌리기:** 원하시면 한국어로 바꿔 두세요.
