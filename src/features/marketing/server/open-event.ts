import "server-only";
import { OPEN_EVENT_LIMIT_ENV, parseOpenEventLimit } from "@/features/marketing/domain/open-event-limit";

/** 선착순 인원(환경변수 OPEN_EVENT_LIMIT). 없거나 숫자가 아니면 null(선착순 문구를 쓰지 않는다). 요청 때마다 읽도록 호출하는 쪽에서 connection() 을 먼저 부른다. */
export const getOpenEventLimit = (): number | null => parseOpenEventLimit(process.env[OPEN_EVENT_LIMIT_ENV]);
