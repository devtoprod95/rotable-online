# 도메인 모델 (오프라인 rotable 기준 참고 자료)

> **먼저 `docs/product/overview.md` 를 읽는다.** 온라인은 행사장 로테이션이 아니라 "우선순위 기반 소개 → 양쪽 OK → 매칭권 구매" 구조다. 이 문서의 로테이션 관련 모델(`RotationTable`, `RotationSeat`, `EventRoster`, `current_round`)은 온라인에서 쓰지 않을 가능성이 높고, `Member` 프로필·`Vote` 의 상호 선택 개념만 재사용 후보다. 충돌하면 product 문서가 우선한다.

원본: `~/project/rotable/app/Models/*.php` (Laravel/Eloquent). 이 문서는 rotable-online 에서 같은 도메인을 TypeScript 로 옮길 때의 기준이다.
rotable-online 은 rotable(오프라인 로테이션 소개팅)과 세계관을 공유하는 **온라인 서비스**이며 **별개 레포**다. 코드·DB 는 공유하지 않고 도메인 모델과 규칙만 이어받는다.

> 상태 표기: **재사용** = 그대로 가져옴 / **변형 필요** = 온라인에 맞게 바꿔야 함 / **미정** = 사용자 확인 전.
> 온라인에서 실제로 어떻게 바뀌는지는 아직 확정되지 않았다. 확정 전에는 아래 "미정" 항목을 임의로 구현하지 않는다.

## 테이블·네이밍

- 도메인 prefix 를 붙인다. 행사 하위 = `event_`, 좌석 = `rotation_`. 단수형·도메인 불명확 이름(`votes`, `logs`) 금지. 자세한 규칙은 `.kiro/steering/table-naming.md`.
- 코드값 컬럼(`status`, `type` 등)은 가능한 값을 comment 로 남긴다.
- 컬럼 이름은 DB 에서 `snake_case`. TS 도메인 타입에서는 `camelCase` 로 매핑한다(매핑 지점은 한 곳, `src/features/<기능>/server/repository.ts` 의 저장소 계층).

## 핵심 모델

### EventRound — `event_rounds` (행사/회차) · 재사용

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `title` | string | 행사명 |
| `type` | `'wine'` \| `'one'` | 와인파티(테이블 단위 단체) / 1:1 소개팅 |
| `status` | `'P'` \| `'S'` \| `'V'` \| `'X'` | 대기 / 진행 / 매칭중(투표) / 종료 |
| `event_time` | datetime | 행사 일시 |
| `voting_opened_at` | datetime? | 매칭 선택이 열린 시각 |
| `closed_at` | datetime? | 종료 시각 |
| `current_round` | int | 현재 턴. 0 = 로테이션 시작 전 |
| `rotation_limit` | int? | 로테이션 횟수 제한. 상한은 테이블 수. 0턴에서만 변경 |
| `drink_enabled` | bool | 1:1 에서 음료 선택 사용 여부 |
| `review_gate_enabled` | bool | 매칭 결과 확인 전 리뷰 인증 요구 |
| `fee_prices` / `early_bird_rates` / `platform_fee_rates` | json | 플랫폼·성별별 가격 / 얼리버드 할인율 / 플랫폼 수수료율 (운영 정산용, 기본 수수료율 20) |
| `created_by` | FK → Admin | 생성 관리자 |

관계: members, rosters, rotationTables, rotationSeats, votes, messages, adminRequests, drinks, paybacks, costs.

### Member — `members` (참가자) · 변형 필요 (소프트 삭제 사용)

한 행사(`event_id`)에 소속된 참가자. 로그인 주체(Authenticatable).

| 구분 | 컬럼 |
|---|---|
| 식별 | `event_id`, `name`, `phone`, `password`(요구사항상 평문 4자리) |
| 기본 프로필 | `gender`('M'/'F'), `birth_year`, `job`, `height`, `mbti`, `region`, `is_smoker` |
| 소개 | `merit`(장점), `ideal_type`, `hobby`, `tmi` |
| 생활 습관 | `drink_capacity`, `drink_frequency`, `has_pet`, `friend_meet_frequency` |
| 가치관 | `religion`, `outer_preference`(배열), `inner_preference`(배열) — '상관없음'은 다른 항목과 함께 선택 불가 |
| 운영 | `platform`('munto'/'frip'), `event_drink_id`, `drink_served_at`, `last_login_at`, `result_reviewed_at` |

- 배열 컬럼(`outer_preference`, `inner_preference`)은 저장 시 선택지 정의 순서로 정렬해 JSON 으로 넣는다.
- 번호표(`ticket_no`)는 `EventRoster` 에 있다. 이탈한 회원은 번호표가 `이탈…` 로 바뀐다(`Member::isLeft()`).
- 현재 자리는 저장하지 않고 `RotationSeat` + `EventRound.current_round` 로 계산한다(`Member::currentTableNo()`).

### RotationTable — `rotation_tables` · 재사용

행사의 테이블. `event_id`, `table_no`(int). 이동 순서는 `table_no` 오름차순이다.

### RotationSeat — `rotation_seats` · 재사용 (**테이블 배정의 단일 저장소**)

기준(홈) 자리 1행. `event_id`, `rotation_table_id`, `event_roster_id`(nullable), `member_id`(nullable).
체크인 시 행이 생기고(`event_roster_id`), 입장등록 시 `member_id` 만 채운다. 턴별 자리는 저장하지 않는다.
`registered()` 스코프 = `member_id` 가 있는 좌석 = 로테이션 참여자.

### EventRoster — `event_rosters` (사전 명단/체크인) · 미정

오프라인 현장 체크인용 명단. `name, gender, height, birth_year, job, merit, platform, pay_type('N'정가/'E'얼리버드/'F'무료), ticket_no, checked_in_at, left_member_id, left_snapshot`.
이탈 = `checked_in_at` 이 있고 `ticket_no` 가 없음(`isLeft()`). **온라인에서 현장 체크인이 필요한지 미정.**

### Vote — `event_votes` · 재사용

`event_id`, `voter_id`, `target_id`(둘 다 Member). 한 회원당 최대 3명(`MAX_VOTES_PER_MEMBER = 3`). 비공개.

### Message — `messages` · 재사용

`event_id`, `sender_type`('member'/'admin'), `sender_id`, `sender_admin_id`, `receiver_id`, `body`, `read_at`.
회원당 최대 5건(`MAX_SENDS_PER_MEMBER`). 진행(S)·매칭중(V) 상태에서만 전송 가능. 상대에게는 익명으로 보인다.

### AdminRequest — `admin_requests` · 변형 필요

회원 → 운영진 요청. `event_id, member_id, table_no, body, reply_body, replied_at, reply_edited_at, reply_read_at, replied_admin_id, read_at, hidden_at`.

### Admin / Role / DeniedRoute — 관리자 계정·RBAC · 재사용

관리자 로그인과 역할별 접근 제한(`DeniedRoute`). 온라인에서도 운영 화면이 필요하므로 가져온다.

### 운영·정산 보조 모델 · 미정

`EventDrink`(1:1 음료 메뉴), `EventPayback`, `EventCost`, `EventBepEstimate`(정산·손익분기), `EventScript`(진행 멘트), `EventPageDetail`/`EventPageDetailSave`(상세페이지 디자이너), `QrLink`, `EventVisitSnapshot`/`VisitorLog`/`SiteStatistic`(방문 통계).
오프라인 운영 성격이 강하다. 온라인에서 쓸 것만 사용자와 확인한 뒤 옮긴다. 필드 상세는 원본 모델 파일을 읽는다.

## 관계 요약

```
EventRound 1─N RotationTable 1─N RotationSeat N─1 Member
EventRound 1─N Member        ┐
EventRound 1─N EventRoster 1─1 RotationSeat (event_roster_id)
EventRound 1─N Vote / Message / AdminRequest (member 참조)
```

## 온라인 확장 시 확인할 사항

`docs/product/overview.md` 의 "아직 정해지지 않은 것" 목록을 따른다.
