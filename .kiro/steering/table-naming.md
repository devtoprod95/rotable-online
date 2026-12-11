---
inclusion: always
---

# DB 테이블 네이밍

도메인 테이블은 그 도메인을 나타내는 prefix 로 묶는다. 테이블명만 보고 도메인을 알 수 있어야 한다.

| 도메인 | prefix | 예시 |
|---|---|---|
| 행사(회차)와 하위 데이터 | `event_` | `event_rounds`, `event_votes` |
| 로테이션(좌석 배치) | `rotation_` | `rotation_tables`, `rotation_seats` |
| 회원(계정·프로필·사진·세션) | `member_` | `member_accounts`, `member_profiles` |
| 관리자(계정·역할·권한·세션) | `admin_` | `admin_accounts`, `admin_roles` |
| 소개권 종류 | `ticket_` | `ticket_plans` |
| 결제(설정·결제·이용권·환불) | `payment_` | `payment_settings`, `payment_purchases`(결제 한 건), `payment_tickets`(이용권 한 장), `payment_refunds` |
| 소개·응답 | `match_` | `match_introductions`, `match_score_entries` |
| 서버 운영 기록(예약 작업 실행, 느린 쿼리·오류) | `system_` | `system_job_runs`, `system_logs` |
| 홍보(판매 플랫폼 상세페이지 등) | `marketing_` | `marketing_detail_pages` |

- 새 테이블은 도메인을 먼저 정하고 prefix 를 붙인다. 새 prefix 를 만들면 이 표를 갱신한다.
- `votes`, `logs`, `items` 같은 단수형·도메인 불명확 이름 금지.
- 어느 도메인에도 속하지 않는 인프라 테이블(세션, 캐시 등)은 prefix 없이 둔다.
- 테이블명은 저장소 계층(`src/features/<기능>/server/repository`)의 한 곳에서만 선언한다.
- `status` 등 코드값 컬럼은 가능한 값을 comment 로 남긴다.
- 원본을 지우기 전에 합계를 옮겨 두는 스냅샷(집계 복사본) 테이블은 이름 끝에 `_snapshot` 을 붙인다(예: `marketing_visit_snapshot`). 원본이 어느 테이블인지는 컬럼 comment 에 적는다.
