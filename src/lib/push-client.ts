import { PUSH_API_URL } from "@/domain/push";

/**
 * 이 기기의 웹 푸시 구독을 끊는다(브라우저 구독 해제 + 서버 기록 삭제). 알림 끄기·로그아웃·탈퇴가 같이 쓴다.
 * 서비스 워커가 없거나(개발 모드) 구독이 없으면 아무것도 하지 않는다. 실패해도 호출한 동작(로그아웃 등)은 계속한다.
 * removeOnServer: 서버 기록도 지울지(탈퇴는 서버가 이미 모두 지웠고 세션도 없어 false).
 */
export async function unsubscribeThisDevice({ removeOnServer = true }: { removeOnServer?: boolean } = {}): Promise<void> {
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
