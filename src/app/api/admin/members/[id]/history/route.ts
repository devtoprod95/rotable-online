import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { MEMBER_HISTORY_SORTS, MEMBER_HISTORY_TABS } from "@/features/introduction/domain/member-history";
import { getMemberIntroSummary, listIntroductionHistory } from "@/features/introduction/server/repository";
import { findMemberForAdmin, listProfilePhotoIds } from "@/features/member/server/repository";
import { PAGE_SIZE, parsePage, pick } from "@/shared/lib/pagination";
import { parseIdParam } from "@/shared/lib/route-id";

/** 회원별 소개·매칭 이력 모달(MemberHistoryButton). ?tab=received|matched|introduced &sort=newest|oldest &page=N. 소개 권한이 있는 관리자만. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = await parseIdParam(params);
  const member = id === null ? null : await findMemberForAdmin(id);
  if (id === null || member === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const query = new URL(request.url).searchParams;
  const tab   = pick(query.get("tab") ?? undefined, MEMBER_HISTORY_TABS.map((t) => t.value), "received");
  const sort  = pick(query.get("sort") ?? undefined, MEMBER_HISTORY_SORTS.map((s) => s.value), "newest");
  const [summary, result] = await Promise.all([
    getMemberIntroSummary(id),
    listIntroductionHistory({
      searchType:  "member",
      q:           "",
      response:    null,
      matchedOnly: tab === "matched",
      memberId:    tab === "introduced" ? undefined : id,
      targetId:    tab === "introduced" ? id : undefined,
      sort,
      page:        parsePage(query.get("page") ?? undefined),
      size:        PAGE_SIZE,
    }),
  ]);

  // 썸네일: 이 회원과 표에 나오는 모든 회원의 얼굴 사진(첫 장)·스타일 사진. 누르면 모두 넘겨 본다.
  const photos = await listProfilePhotoIds([id, ...result.items.flatMap((r) => [r.memberId, r.targetId])]);

  return apiSuccess({
    photos,
    member: { name: member.name, status: member.status, gender: member.gender, birthYear: member.birthYear, region: member.region },
    summary,
    tab,
    sort,
    ...result,
  });
}
