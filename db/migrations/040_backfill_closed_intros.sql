-- 이미 정지·탈퇴된 회원과 끝나지 않은 다른 회원의 소개를 반환한다(039 이전에 정지·탈퇴된 회원은 정리되지 않았다).
-- 규칙은 closeIntroductionsWith(src/server/repositories/introduction.ts)와 같다: 답 대기 행, 또는 서로 매칭 희망이 아닌 매칭 희망 행. 매칭권 주문이 걸린 행은 뺀다.
UPDATE match_introductions i
   SET returned_at     = now(),
       returned_reason = CASE m.status WHEN 'withdrawn' THEN 'withdrawn' ELSE 'suspended' END
  FROM member_accounts m
 WHERE m.id = i.target_id
   AND m.status IN ('suspended', 'withdrawn')
   AND i.returned_at IS NULL
   AND NOT EXISTS (SELECT 1 FROM payment_orders o WHERE o.introduction_id = i.id)
   AND (
         i.response = 'none'
      OR (i.response = 'ok' AND NOT EXISTS (
            SELECT 1 FROM match_introductions r WHERE r.member_id = i.target_id AND r.target_id = i.member_id AND r.response = 'ok'))
   );
