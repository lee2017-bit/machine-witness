# Marketplace 게시 신청 순서 (직접 하실 일)

**목적:** 보너스상 "Best Marketplace published app"은 게시 완료 또는 게시 신청만으로 대상이 됩니다. 신청 후 받는 **목록 링크나 리뷰 티켓 링크**를 Devpost에 적어야 합니다.

**걸리는 시간:** 약 30분. 입력할 문구는 모두 `docs/MARKETPLACE_LISTING.md`에, 이미지는 모두 `docs/marketplace/` 폴더에 있습니다.

> **가장 중요한 주의:** 반드시 **Marketplace용 앱**(앱 ID가 `0c80765f`로 시작)을 고르세요.
> 심사용 앱(`e49ff9dc`로 시작)을 고르면 설치 링크 공유가 막혀, 심사위원이 앱을 설치할 수 없게 됩니다.

## 0. 준비물 (PC 권장)

1. 이미지 파일 10개를 PC에 내려받으세요.
   - 폴더 링크: https://github.com/lee2017-bit/near-miss-radar/tree/main/docs/marketplace
   - 파일을 하나씩 열고 오른쪽 위 **Download raw file** 버튼을 누르면 됩니다.
   - 채팅으로도 같은 파일을 보내 드렸습니다.
2. 문구 문서를 다른 탭에 열어 두세요.
   - https://github.com/lee2017-bit/near-miss-radar/blob/main/docs/MARKETPLACE_LISTING.md
   - 회색 상자 안의 문장을 그대로 복사해 붙여 넣으면 됩니다.

## 1. 신청 화면 열기

1. https://marketplace.atlassian.com/manage/apps/create 에 접속하세요.
   - 파트너 프로필(Jaewon Lee)을 만든 Atlassian 계정으로 로그인합니다.
2. 앱 종류를 묻는다면 **Cloud** 또는 **Forge app**을 고르세요.
3. 앱 목록이 나오면 **Near-Miss Radar (앱 ID `0c80765f-…`)**를 고르세요.
   - 같은 이름의 앱이 두 개 보입니다. **ID 앞자리로 꼭 확인하세요.**
   - 목록에 없으면 멈추고 화면을 캡처해 보내 주세요. 개발자 콘솔의 공유 설정을 제가 다시 확인하겠습니다.
4. **Marketplace Partner Agreement**가 나오면 직접 읽고 동의하세요.
   - 무료 앱이라 결제 정보는 묻지 않을 것으로 예상합니다.
   - 결제나 은행 정보를 요구하면 입력하지 말고 화면을 보내 주세요.

## 2. 기본 정보

`MARKETPLACE_LISTING.md`의 **Basics** 표 순서대로 입력합니다.

| 칸 | 넣을 값 |
|---|---|
| App name | `Near-Miss Radar` |
| Tagline | 문서의 Tagline 회색 상자 |
| Summary | 문서의 Summary 회색 상자 |
| Pricing / Payment model | **Free** |
| Logo | `logo-144.png` |
| Banner (있으면) | `banner-1120x548.png` |
| Categories | Reports, Integrations, IT & helpdesk 중 화면에 있는 것 (최대 개수만큼) |
| Keywords (있으면) | 문서의 Keywords 줄 |
| EULA / End user terms | Atlassian 표준 약관 선택지가 있으면 그것 |

## 3. 하이라이트 3개

하이라이트마다 아래 다섯 칸을 채웁니다. 문서의 `### 1.`, `### 2.`, `### 3.` 절과 1:1로 대응합니다.

| 칸 | 1번 | 2번 | 3번 |
|---|---|---|---|
| Title | 1번 Title | 2번 Title | 3번 Title |
| Summary | 1번 Summary 상자 | 2번 Summary 상자 | 3번 Summary 상자 |
| Screenshot (1840x900) | `highlight-1-radar.png` | `highlight-2-hotspot.png` | `highlight-3-verify.png` |
| Cropped (580x330) | `highlight-1-radar-crop.png` | `highlight-2-hotspot-crop.png` | `highlight-3-verify-crop.png` |
| Caption | 1번 Caption 상자 | 2번 Caption 상자 | 3번 Caption 상자 |

1번 하이라이트에 추가 스크린샷 칸이 있으면 `screenshot-worker-portal.png`와 그 아래 상자의 설명을 넣으세요.

## 4. 상세 설명과 링크

| 칸 | 넣을 값 |
|---|---|
| More details / Description | 문서의 More details 상자 전체 |
| Video (선택) | 비워 두세요. 영상이 나오면 30초 이하 버전을 따로 만들어 나중에 추가합니다 |
| Documentation URL | https://github.com/lee2017-bit/near-miss-radar-docs/blob/main/SETUP.md |
| Privacy policy URL | https://github.com/lee2017-bit/near-miss-radar-docs/blob/main/PRIVACY.md |
| Support / Issue tracker URL | https://github.com/lee2017-bit/near-miss-radar-docs/issues |
| Support email | jaewon.lee2027@gmail.com |

## 5. Privacy & Security 탭

문서의 **Privacy & Security tab** 표를 보고 답합니다. 질문 문구는 화면과 조금 다를 수 있습니다. 핵심 답은 아래와 같습니다.

- **데이터 저장 위치:** Atlassian(Forge 저장소)에만 저장. 외부 서버 없음.
- **외부 전송(egress) / 제3자:** 없음.
- **개인정보:** 계정 ID·이름·이메일을 저장하지 않음. 작업자 보고의 짧은 메모에는 이름을 쓰지 말라고 안내함.
- **데이터 레지던시:** Forge 호스팅 저장소만 사용.
- **보안 연락처:** 위 지원 이메일. 버그 바운티 없음.
- **API 권한 사유:** 문서의 **Scope justifications** 표를 그대로 붙여 넣으세요.

모르는 질문이 나오면 그 화면을 캡처해 보내 주세요. 답을 정리해 드리겠습니다.

## 6. 제출과 링크 저장

1. **Submit** (또는 Submit for approval)을 누르세요.
2. 제출 후 화면이나 메일에 나오는 링크 두 가지를 복사해 채팅으로 보내 주세요.
   - **목록 링크:** `marketplace.atlassian.com/apps/…` 형태
   - **리뷰 티켓 링크:** 심사 진행 상황을 보여 주는 지원 티켓 링크 (메일로 올 수 있음)
   - 둘 중 하나만 있어도 됩니다. Devpost 보너스상 칸에 이 링크를 넣습니다.
3. 심사는 보통 1주일 안팎 걸립니다. Atlassian이 수정을 요청하면 그 메일을 보내 주세요.
