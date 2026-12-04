-- 이미 정지·탈퇴된 회원이 보낸 쪽의 끝나지 않은 소개도 반환한다(closeIntroductionsWith 의 2번 방향과 같은 규칙).
-- 정지가 풀렸을 때 오래된 기한으로 바로 다시 정지되거나, 상대가 오래된 매칭 희망 때문에 바로 정지되지 않게 한다.
UPDATE match_introductions i
   SET returned_at     = now(),
       returned_reason = CASE m.status WHEN 'withdrawn' THEN 'withdrawn' ELSE 'suspended' END
  FROM member_accounts m
 WHERE m.id = i.member_id
   AND m.status IN ('suspended', 'withdrawn')
   AND i.returned_at IS NULL
   AND NOT EXISTS (SELECT 1 FROM payment_orders o WHERE o.introduction_id = i.id)
   AND (
         i.response = 'none'
      OR (i.response = 'ok' AND NOT EXISTS (
            SELECT 1 FROM match_introductions r WHERE r.member_id = i.target_id AND r.target_id = i.member_id AND r.response = 'ok' AND r.returned_at IS NULL))
   );
