---
inclusion: always
---

# 상태 표시 통일

같은 대상의 상태는 **회원 화면(홈·내 정보)과 관리자 화면이 같은 이름**으로 보여 준다. 화면마다 따로 고르지 않는다.

## 상태는 대상별로 따로 둔다

| 대상 | 값 | 이름의 원본 | 저장 |
|---|---|---|---|
| 회원 | 심사 대기 · 승인 완료 · 승인 거절 · 정지 · 탈퇴 | `MEMBER_STATUS_LABEL` (`src/features/member/domain/member-options.ts`) | `member_accounts.status` |
| 이용권 | 결제 완료 · 환불 완료 | `TICKET_STATUS_LABEL` (`src/features/payment/domain/payment.ts`) | `payment_tickets.status` |

- 회원 상태 자리에 이용권 상태를 섞지 않는다. 승인 완료 회원도 "승인 완료"로 보인다. 결제 상태는 주문·결제 화면과 홈의 결제 안내 카드에서 따로 보여 준다.
- 상태 이름은 위 `*_LABEL` 한 곳에서만 정한다. 화면에 상태 문자열을 직접 적지 않는다.
- 회원 화면과 관리자 화면 모두 `MEMBER_STATUS_LABEL[member.status]` / `MemberStatusBadge` 를 쓴다. 상태 필터, 대시보드 집계도 같은 값이다.
- 새 상태 표시 화면을 만들거나 상태 이름을 바꿀 때는 **회원 화면과 관리자 화면에서 같은 대상을 찾아 같이 확인**한다. 한쪽만 고치지 않는다.
- 배지 색은 `docs/design/admin.md` 의 상태 표를 따른다. 새 상태를 추가하면 그 표와 `MemberStatusBadge` 의 색도 함께 추가한다.
