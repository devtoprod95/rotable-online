# 도메인 규칙 (오프라인 rotable 기준 참고 자료)

> **먼저 `docs/product/overview.md` 를 읽는다.** 상태 전이·로테이션 턴 계산은 오프라인 행사 전용이다. 온라인에서 재사용 가능성이 높은 것은 "상호 선택만 성사" 규칙과 단일 저장소 원칙이다. 충돌하면 product 문서가 우선한다.

원본: `~/project/rotable/README.md` "서비스 동작 방식", `app/Models/EventRound.php`, `app/Services/Rotation/*`.
구현은 `src/domain/` 의 순수 함수에 둔다. 같은 판정 규칙을 여러 곳에 복사하지 않는다.

## 행사 상태 전이 (`EventRound.status`)

```
P(대기) ─[로테이션 처음 진행]→ S(진행) ─[매칭 시작]→ V(매칭중) ─[마감]→ X(종료)
```

| 전이 | 트리거 | 발행 이벤트 |
|---|---|---|
| P → S | 관리자가 로테이션을 처음 진행 | `RotationUpdated` |
| S → V | 관리자가 매칭 시작 (와인파티만) | `EventVotingOpened` |
| S/V → X | 관리자 수동 종료, 또는 자동 마감 | `EventClosed` |

- 1:1(`one`)은 V 단계를 건너뛴다. S 에서 바로 매칭 선택이 열리고 이때 `voting_opened_at` 이 기록된다.
- 자동 마감: 행사 **다음 날 오전 9시**(`votingClosesAt()`)가 지난 V 행사를 매일 9시 스케줄러가 X 로 전환한다.
- 종료 후 회원 접근 만료: `event_time + 2일`(`MEMBER_ACCESS_DAYS`).

## 매칭 선택 가능 판정 (`isMatchSelectable`)

- 1:1: 상태가 S 또는 V.
- 와인파티: 상태가 V (그리고 자동 마감 시각 이전).

## 로테이션 (턴 계산)

- 턴은 행으로 저장하지 않는다. `event_rounds.current_round` 숫자 하나(0 = 시작 전)이며 관리자가 진행할 때마다 +1.
- 기준(홈) 자리만 `rotation_seats` 에 저장하고, t턴의 자리는 계산한다.
  - 여자 고정. 1턴 이하이면 기준 자리 그대로.
  - 남자는 2턴부터 `table_no` 오름차순으로 (round-1)칸 이동, 마지막 다음은 첫 번째로 순환.
- 마지막 턴(`maxRound`): `rotation_limit` 이 있으면 `min(limit, 테이블 수)`, 없으면 테이블 수.
- 구현: `src/domain/event-round.ts` 의 `seatedTableNoFor()`, `maxRound()`, `isLastRound()`.

## 투표(매칭)

- 한 회원이 최대 3명을 비공개로 지목, 마감 전까지 수정 가능.
- **상호 매칭**: A→B 와 B→A 가 모두 있어야 성사. 단방향은 매칭이 아니다.
- 매칭 쌍 목록은 남자(voter) 기준으로 한 번씩만 노출한다(A↔B 중복 방지).

## 메시지·요청

- 메시지: 회원당 최대 5건, S/V 상태에서만 전송, 이성 상대에게 익명.
- 관리자 요청: 자리 번호와 함께 저장, 관리자 화면에 실시간 반영.

## 실시간 이벤트 (rotable 은 Reverb/Pusher)

| 이벤트 | 시점 | 참가자 화면 |
|---|---|---|
| `RotationUpdated` | 턴 진행 | 내 테이블/상대 갱신 |
| `EventVotingOpened` | 매칭 시작 | 매칭 탭 열림 |
| `EventClosed` | 종료 | 결과 탭으로 이동 |
| `MessageSent` / `MessageRead` | 메시지 전송/읽음 | 메시지함 갱신 |
| `AdminRequestSent` / `AdminRequestRead` | 요청 전송/확인 | 요청 상태 갱신 |

온라인 버전의 실시간 수단(SSE, WebSocket, 외부 서비스)은 **미정**이다.

## 단일 저장소 (Single Source of Truth)

| 사실 | 단일 저장소 | 비고 |
|---|---|---|
| 누가 몇 번 테이블에 앉는가 | `rotation_seats.rotation_table_id` | 명단·회원에 테이블을 따로 두지 않는다 |
| 행사의 테이블 목록·이동 순서 | `rotation_tables` (`table_no` 오름차순) | |
| 현재 턴 | `event_rounds.current_round` | 턴별 자리는 계산 |
| 이탈 여부(명단 / 회원) | `EventRoster.isLeft()` / `Member.isLeft()` | 조건식을 복사하지 않는다 |
| 로테이션 참여 좌석 | `RotationSeat.registered()` | |
| (온라인) 회원의 남은 소개 수 | 저장하지 않음. `computeQuota()` = 결제 완료된 이용권 주문(`payment_orders.profile_count`)의 합 + 운영진 조정(`match_quota_adjustments.amount`)의 합 - `match_introductions` 건수 | 카운터 컬럼을 두지 않는다 |
| (온라인) 회원 점수 | 원본은 `match_score_entries.points`(추가만 함). `member_accounts.match_score` 는 합계 복사본이고 기록이 추가될 때 DB 트리거가 같이 더한다 | 앱 코드가 `match_score` 를 직접 고치지 않는다. 기록을 고치거나 지우지 않고 반대 점수를 추가한다 |
| (온라인) 고를 수 있는 선호 조건 수 | 저장하지 않음. `getPrefPickState()` = 기본 개수(`member_accounts.pref_pick_limit`) + 지금 이용권(결제 완료된 가장 최근 이용권 주문)의 `payment_orders.pick_count`, 최대 6 | |
| (온라인) 이용권 결제 상태(결제 대기·결제 확인 중·결제 완료) | `payment_orders.status`. 회원 상태에 복사하지 않는다 | 표시 이름은 `ORDER_STATUS_LABEL`. 회원 상태와 따로 표시한다 |
| (온라인) 서로 OK 여부 | 저장하지 않음. 양쪽 `match_introductions.response` 가 모두 `ok` 인가로 판정 | |
| (온라인) 이용권 이름·소개 수·가격, 매칭권 가격·입금 계좌 | `ticket_plans`, `payment_settings` | 주문(`payment_orders`)의 금액·소개 수는 주문 시점 스냅샷 |

과거 사고: 명단과 좌석에 테이블을 따로 저장해 화면마다 다른 값을 봤다(rotable, 2026-11-30 통합). 온라인에서는 처음부터 한 곳에만 둔다.
