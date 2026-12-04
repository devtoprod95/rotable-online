import { MEMBER_EVENT, REALTIME_HEARTBEAT_MS } from "@/features/system/domain/realtime";
import { apiFail } from "@/shared/lib/api-response";
import { subscribeMember } from "@/features/system/server/realtime";
import { getCurrentMember } from "@/features/auth/server/session";

/**
 * 회원 실시간 알림 스트림(SSE). 브라우저의 EventSource 가 연결해 두면, 서버가 보낸 이벤트마다 화면이 스스로 다시 읽는다.
 * 웹소켓이 아니라 SSE 를 쓰는 이유: 서버 → 브라우저 한 방향이면 충분하고, 일반 HTTP 라 Railway·PWA 에서 설정 없이 되며, 끊기면 브라우저가 알아서 다시 연결한다.
 */
export async function GET(request: Request) {
  const member = await getCurrentMember();
  if (member === null) {
    return apiFail("로그인이 필요합니다.", 401);
  }

  const encoder = new TextEncoder();
  let cleanup   = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          cleanup();
        }
      };

      const unsubscribe = subscribeMember(member.id, (type) => send(`event: refresh\ndata: ${type}\n\n`));
      const heartbeat   = setInterval(() => send(": ping\n\n"), REALTIME_HEARTBEAT_MS);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // 이미 닫힘
        }
      };

      request.signal.addEventListener("abort", cleanup);
      send(`retry: 5000\nevent: ready\ndata: ${MEMBER_EVENT.STATUS}\n\n`);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type":      "text/event-stream; charset=utf-8",
      "Cache-Control":     "no-cache, no-transform",
      Connection:          "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
