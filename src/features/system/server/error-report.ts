import "server-only";
import { notifyAdmin } from "@/features/system/server/telegram";

/**
 * 시스템 오류 보고(rotable 의 TelegramNotifier::sendErrorAlert 와 같은 형식). 처리하지 못한 서버 오류·예약 작업 실패·화면 오류를
 * 운영진 텔레그램(TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID)으로 보낸다. 보고가 실패해도 원래 흐름은 막지 않는다.
 * - 운영(production)에서만 보낸다. 개발에서도 받고 싶으면 TELEGRAM_DEV_ALERTS=1.
 * - 같은 오류(종류·메시지·위치)는 10분에 한 번만, 서버 하나당 1시간에 30건까지만 보낸다(오류가 쏟아질 때 채팅방을 덮지 않게).
 * - 헤더·쿠키·쿼리스트링·요청 본문은 보내지 않는다(개인정보).
 */
export interface ErrorContext {
  where:   string;  // 어디서(예: "요청", "예약 작업", "화면", "큐")
  method?: string;
  path?:   string;  // 쿼리스트링을 뺀 경로
  route?:  string;  // 라우트 파일 경로(예: /api/member/photos)
  extra?:  string;  // 작업 이름 등
}

const SAME_ERROR_MS = 10 * 60_000;
const HOURLY_LIMIT  = 30;

const globalForReport = globalThis as unknown as { errorReport?: { last: Map<string, number>; hour: number; count: number } };
const state           = (globalForReport.errorReport ??= { last: new Map(), hour: 0, count: 0 });

const escapeHtml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 스택에서 우리 코드(src/)의 첫 위치를 뽑는다. 없으면 첫 줄. */
function locationOf(error: Error): string {
  const lines = (error.stack ?? "").split("\n").slice(1).map((l) => l.trim());
  const ours  = lines.find((l) => l.includes("/src/") && !l.includes("node_modules")) ?? lines[0] ?? "";

  return ours.replace(/^at\s+/, "").replace(/.*\/src\//, "src/").slice(0, 200);
}

function shouldSend(key: string): boolean {
  const now  = Date.now();
  const hour = Math.floor(now / 3_600_000);

  if (state.hour !== hour) {
    state.hour  = hour;
    state.count = 0;
  }

  if ((state.last.get(key) ?? 0) > now - SAME_ERROR_MS || state.count >= HOURLY_LIMIT) {
    return false;
  }

  state.last.set(key, now);
  state.count += 1;
  if (state.last.size > 500) {
    state.last.clear();
  }

  return true;
}

export async function reportError(error: unknown, context: ErrorContext): Promise<void> {
  try {
    if (process.env.NODE_ENV !== "production" && process.env.TELEGRAM_DEV_ALERTS !== "1") {
      return;
    }

    const err      = error instanceof Error ? error : new Error(String(error));
    const location = locationOf(err);
    if (!shouldSend(`${err.name}|${err.message}|${location}|${context.where}`)) {
      return;
    }

    const env   = process.env.RAILWAY_ENVIRONMENT_NAME || process.env.NODE_ENV || "";
    const lines = [
      "🚨 <b>시스템 에러 발생</b> (Rotable Online)",
      env ? `🌐 <b>환경</b> : ${escapeHtml(env)}` : "",
      `🧭 <b>구분</b> : ${escapeHtml(context.where)}${context.extra ? ` · ${escapeHtml(context.extra)}` : ""}`,
      "",
      `❗ <b>예외</b> : <code>${escapeHtml(err.name)}</code>`,
      `💬 <b>메시지</b> : ${escapeHtml(err.message.slice(0, 500) || "(메시지 없음)")}`,
      location ? `📄 <b>위치</b> : ${escapeHtml(location)}` : "",
      context.method || context.path ? `\n🔗 <b>요청</b> : ${escapeHtml(`${context.method ?? ""} ${context.path ?? ""}`.trim())}` : "",
      context.route ? `🗂 <b>라우트</b> : ${escapeHtml(context.route)}` : "",
    ].filter((line) => line !== "");

    await notifyAdmin(lines.join("\n"), true);
  } catch {
    // 보고 실패는 무시한다(원래 오류 처리를 막지 않는다).
  }
}
