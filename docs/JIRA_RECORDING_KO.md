# 실제 Jira 화면 녹화 안내 (마감 12/23 05:00 KST 전)

## 왜
대회 규정(Official Rules 4조, 12/14 원문):
- "should include footage that shows the Project functioning on the device for which it was built"
- 심사 기준 Presentation: "Does the video clearly demonstrate the project working end-to-end?"

지금 영상의 앱 장면은 브라우저 미리보기 화면입니다. 실제 Jira 화면으로 바꾸면 이 두 조건을 그대로 채웁니다.

## 무엇을 (한 번에 이어서 찍으면 세션이 잘라 씁니다)
| 영상 위치 | 길이 | 화면에 보여야 하는 것 |
|---|---|---|
| 0:13 오프닝 | 10초 | Witness board 맨 위 띠(기계 66 · 사람 17)와 검은 센서 평면도 |
| 0:42 로봇 장면 끝 | 5초 | Simulate shift로 점이 새로 뜨는 센서 평면도 |
| 0:58 교차 확인 | 10초 | 왼쪽 Witness log의 ✓ Matches ... 줄 |
| 1:08 점검 | 20초 | Run hotspot scan → 초록 배너 → B7 작업 항목의 Near-miss evidence 패널 |
| 1:28 검증 | 26초 | Hotspots 탭 세 칸(Needs action / Verifying fix / Fix worked) |
| 2:11 조치 기록 | 12초 | 패널에 조치 입력 → Record |
| 2:23 Rovo | 17초 | Ask Safety Brief → Rovo 답변 (선택) |

## 어떻게 (약 15분, 녹화 자체는 4분 정도)
1. Jira 언어를 영어로: https://id.atlassian.com/manage-profile/account-preferences → Language → English (US)
2. Chrome 창을 최대화하고 확대 110%로 둡니다(Ctrl + 마우스 휠). 녹화 직전에 **F11**(전체 화면)을 눌러 탭과 주소창이 영상에 나오지 않게 합니다(끝나면 F11로 되돌림).
3. Witness board 열기: https://one-atlas-gyfl.atlassian.net/jira/software/projects/SAFE/apps/e49ff9dc-a7eb-470d-9114-aaf14692d3d1/036ece6b-5ac7-4896-89a0-e367b314b2e6
   (안 열리면 SAFE 스페이스 상단 탭이나 More에서 Machine Witness)
4. **Setup** 탭 → **Install demo site** → 20초 기다린 뒤 **Witness board** 탭으로 돌아옵니다. 파란 "How it works" 안내가 보이면 ×로 닫습니다.
5. 녹화 시작: Windows는 **Win + Alt + R**(다시 누르면 멈춤, 파일은 동영상 → 캡처 폴더), Mac은 Cmd + Shift + 5. 동작 사이마다 3초씩 멈춥니다.
6. 맨 위 띠와 평면도를 5초 보여 준 뒤, 왼쪽 Witness log에서 ✓ 표시가 있는 줄이 보이게 천천히 내려 5초 멈춥니다.
7. **Simulate shift** → 15초 → **Stop shift simulation**
8. **Run hotspot scan** → 초록 배너 5초 → **Hotspots** 탭 10초 → B7 카드의 SAFE-숫자를 눌러 작업 항목을 엽니다.
9. 오른쪽 **Near-miss evidence** 패널을 10초 보여 준 뒤, 입력칸에 `Installed a convex mirror and a stop line at the corner`를 넣고 **Record and start 14-day check**를 누릅니다.
10. (선택) Witness board로 돌아가 **Ask Safety Brief** → Rovo 답이 끝날 때까지 기다린 뒤 천천히 스크롤 → 녹화 멈춤.

(선택) 작업자 신고 화면도 실제로 바꾸려면: 창을 좁게 줄이고 https://one-atlas-gyfl.atlassian.net/servicedesk/customer/portal/5/create/320?zone=B7 을 열어 평면도의 B7 모서리를 누르고 "Very close"를 고르는 모습을 따로 15초 찍습니다.

## 파일 보내기
녹화 파일을 이 채팅에 첨부합니다. 크기 때문에 안 올라가면 Google Drive 공유 링크를 보내 주세요. 받은 날 세션이 장면을 잘라 넣고 "local preview" 표시를 뗀 새 영상을 만들어 드립니다. 그 뒤 YouTube 업로드와 Devpost 영상 링크 교체는 마감 전에 직접 하시면 됩니다.

## 주의
- 데모 사이트는 Install demo site를 누를 때마다 SAFE 프로젝트에 작업 항목이 새로 생깁니다(정상).
- 마감(12/23 05:00 KST) 뒤에는 영상과 제출물을 바꿀 수 없습니다(규정 5조).
