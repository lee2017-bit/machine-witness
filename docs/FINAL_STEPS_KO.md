# 출국 전 제출 순서 (최소 경로)

**목표:** 일요일(12/6)까지 Devpost 제출. 마감은 12/23 05:00 KST이고, 제출 후에도 마감 전까지는 수정할 수 있습니다.

**로봇은 뺐습니다.**
- 영상의 로봇 장면은 앱의 시뮬레이션 화면으로 바꾸고, 화면에 "시뮬레이션"이라고 표시했습니다.
- 제출 글에서도 "실제 로봇에서는 아직 돌려 보지 않음"으로 정확히 고쳤습니다.

**영상은 지금 상태로 올려도 됩니다.** 앱 미리보기 화면에는 "local preview · demo data" 표시가 붙어 있습니다. 시간이 되면 아래 ⑤를 해 주세요. 실제 Jira 화면으로 바꾸면 심사에서 더 좋습니다.

## 반드시 해야 하는 일 (약 40분)

### ① YouTube 업로드 (10분)
- 영상: 채팅으로 보낸 `near-miss-radar-final.mp4`
- 제목, 설명, 설정은 `docs/video/YOUTUBE.md`에 있습니다.
- **공개(Public)**로 올리고, 시청자층은 "아동용 아님"을 고르세요.

### ② Devpost 제출 (20분)
1. https://codegeist2026.devpost.com 에 로그인하고 **Join hackathon**이 눌려 있는지 확인합니다.
2. **Enter a submission**(또는 Start project)을 누릅니다.
3. 칸마다 `docs/DEVPOST_FORM.md` 표대로 붙여 넣습니다.
4. 보너스상은 ③에서 고른 것을 선택합니다.
5. **Submit**을 누릅니다.

### ③ 보너스상 하나 고르기
- **추가 작업 없이:** **Best app with Atlassian MCP**를 고르고, 제출 글의 "Bonus prize write-up (use this instead…)" 절을 붙여 넣으세요. MCP 도구와 공개 SKILL.md는 이미 준비돼 있습니다.
- **30분 더 쓸 수 있으면:** Marketplace 게시를 신청하고(`docs/MARKETPLACE_SUBMIT_GUIDE_KO.md`) **Best Marketplace published app**을 고르세요. 신청 후 받은 링크를 Devpost에 넣습니다.

### ④ 근로계약서 확인
- 겸업과 직무발명(IP) 조항을 확인하세요. 제출물은 본인 단독 소유여야 합니다.
- 문제가 있으면 제출하지 말고 알려 주세요.

## 하면 더 좋은 일

### ⑤ Jira 화면 녹화 (15분)
- 준비, 녹화 순서, 파일 보내는 방법은 지난 안내와 같습니다. 아래 "Jira 녹화 순서"를 보세요.
- 파일을 보내 주시면 1시간 안에 실제 Jira 화면으로 바꾼 영상을 드립니다. 이미 올린 YouTube 영상은 교체해서 다시 올리면 됩니다.

### ⑥ 코드 저장소 공개
- 대회 규칙상 필수는 아닙니다. 심사위원은 설치 링크로 앱을 설치합니다.
- 공개하면 기술 점수에 도움이 될 수 있습니다. 원하시면 제가 바꿀 수 있습니다.

---

## Jira 녹화 순서 (⑤를 할 때만)

**준비**
1. https://id.atlassian.com/manage-profile/account-preferences → **Language** → **English (US)**
2. 레이더 화면을 엽니다: https://one-atlas-gyfl.atlassian.net/jira/software/projects/SAFE/apps/e49ff9dc-a7eb-470d-9114-aaf14692d3d1/036ece6b-5ac7-4896-89a0-e367b314b2e6
   - 안 열리면 SAFE 스페이스 상단 탭(또는 **More**)에서 **Near-Miss Radar**를 누르세요.
3. **Setup** → **Install demo site**를 누르고 20초 기다립니다.
4. Chrome 전체 화면(F11), 확대 110%로 맞춥니다.
5. 녹화 도구를 켭니다. Windows는 Win+Alt+R, Mac은 Cmd+Shift+5입니다.

**녹화 (동작 사이마다 3초씩 멈추기)**
1. **Radar** 탭에서 B7 위에 마우스를 5초 올려 둡니다.
2. **Simulate shift** → 15초 기다림 → **Stop shift simulation**
3. **Run hotspot scan** → 배너가 보이게 5초 기다림
4. 배너에 나온 B7 작업 항목(SAFE-숫자)을 열어 **Near-miss evidence** 패널을 10초 보여 줍니다.
5. 패널 입력칸에 `Installed a convex mirror and a stop line at the corner`를 입력하고 **Record and start 14-day check**를 누릅니다.
6. 레이더 화면으로 돌아가 **Hotspots** 탭을 10초 보여 줍니다.
7. **Ask Safety Brief**를 누르고, Rovo가 답을 마칠 때까지 기다린 뒤 천천히 스크롤합니다.
8. 녹화를 멈추고 파일을 이 채팅에 첨부합니다. 용량 때문에 안 올라가면 Google Drive 공유 링크로 보내 주세요.
