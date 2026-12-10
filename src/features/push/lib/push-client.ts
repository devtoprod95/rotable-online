import { PUSH_API_URL } from "@/features/push/domain/push";

/**
 * 설치한 앱 아이콘의 숫자 배지(Badging API). 0 이면 지운다. 지원하지 않는 브라우저(안드로이드 크롬·브라우저 탭 등)에서는 아무것도 하지 않는다.
 * 숫자의 원본은 받은 알림 목록의 안 읽은 수(countUnreadMemberPush · countUnreadAdminPush)다.
 */
export async function setAppBadge(count: number): Promise<void> {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };

  try {
    if (count > 0) {
      await nav.setAppBadge?.(count);
    } else {
      await nav.clearAppBadge?.();
    }
  } catch {
    // 권한이 없거나 지원하지 않으면 배지 없이 둔다.
  }
}

/**
 * 이 기기의 웹 푸시 구독을 끊는다(브라우저 구독 해제 + 서버 기록 삭제). 알림 끄기·로그아웃·탈퇴가 같이 쓴다.
 * 서비스 워커가 없거나(개발 모드) 구독이 없으면 아무것도 하지 않는다. 실패해도 호출한 동작(로그아웃 등)은 계속한다.
 * removeOnServer: 서버 기록도 지울지(탈퇴는 서버가 이미 모두 지웠고 세션도 없어 false).
 */
export async function unsubscribeThisDevice({ removeOnServer = true }: { removeOnServer?: boolean } = {}): Promise<void> {
  await setAppBadge(0); // 로그아웃·탈퇴·대행 종료 뒤에는 이 회원의 새 알림 수를 아이콘에 남기지 않는다

  try {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub === null) {
      return;
    }

    if (removeOnServer) {
      await fetch(PUSH_API_URL, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
    }
    // 브라우저 구독을 끊으면 서버 기록이 남아 있어도 다음 발송 때 만료(410)로 지워진다.
    await sub.unsubscribe();
  } catch {
    // 구독 해제에 실패해도 로그아웃·탈퇴는 계속한다.
  }
}
