import "server-only";

/**
 * 운영진 텔레그램 알림. 봇 토큰·채팅 id 는 rotable 과 같은 환경변수(TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID)를 쓴다.
 * 알림이 실패해도 결제 흐름을 막지 않는다: 설정이 없으면 건너뛰고, 전송 오류는 로그만 남기고 false 를 돌려준다.
 */
export async function notifyAdmin(text: string, html = false): Promise<boolean> {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_ADMIN_CHAT_ID: chatId } = process.env;
  if (!token || !chatId) {
    console.warn("텔레그램 설정(TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID)이 없어 알림을 보내지 않았습니다.");

    return false;
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ chat_id: chatId, text, ...(html ? { parse_mode: "HTML", disable_web_page_preview: true } : {}) }),
      signal:  AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error("텔레그램 알림 실패", res.status);
    }

    return res.ok;
  } catch (error) {
    console.error("텔레그램 알림 실패", error);

    return false;
  }
}
