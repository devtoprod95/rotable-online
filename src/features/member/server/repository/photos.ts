import "server-only";
import type { PhotoKind } from "@/features/member/domain/member-options";
import { prisma } from "@/shared/server/prisma";
import type { PhotoToSave } from "./signup";

/** 회원 사진 조회와 교체. */

/** 본인 소유 사진만 조회한다. 소유자가 다르면 null. */
export async function findOwnPhoto(
  photoId:  number,
  memberId: number,
): Promise<{ fileKey: string; mime: string; kind: string } | null> {
  return prisma.memberPhoto.findFirst({ where: { id: photoId, memberId }, select: { fileKey: true, mime: true, kind: true } });
}

/** 다른 회원이 볼 수 있는 사진(얼굴·스타일)인지 확인하기 위한 조회. 신분증·직업 증명은 돌려주지 않는다. */
export async function findSharablePhoto(photoId: number): Promise<{ fileKey: string; mime: string; kind: string; ownerId: number } | null> {
  const row = await prisma.memberPhoto.findFirst({
    where:  { id: photoId, kind: { in: ["face", "style"] } },
    select: { fileKey: true, mime: true, kind: true, memberId: true },
  });

  return row ? { fileKey: row.fileKey, mime: row.mime, kind: row.kind, ownerId: Number(row.memberId) } : null;
}

export async function listPhotoIds(memberId: number): Promise<{ id: number; kind: PhotoKind }[]> {
  const rows = await prisma.memberPhoto.findMany({
    where:   { memberId },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }],
    select:  { id: true, kind: true },
  });

  return rows.map((r) => ({ id: Number(r.id), kind: r.kind as PhotoKind }));
}

/** 여러 회원의 얼굴·스타일 사진 id 를 한 번에(관리자 이력 모달의 썸네일). 얼굴 → 스타일 순서. 사진이 없는 회원은 빈 배열. */
export async function listProfilePhotoIds(memberIds: number[]): Promise<Record<number, { id: number; kind: PhotoKind }[]>> {
  const ids  = [...new Set(memberIds)];
  const rows = ids.length === 0 ? [] : await prisma.memberPhoto.findMany({
    where:   { memberId: { in: ids.map(BigInt) }, kind: { in: ["face", "style"] } },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }],
    select:  { id: true, kind: true, memberId: true },
  });
  const map: Record<number, { id: number; kind: PhotoKind }[]> = Object.fromEntries(ids.map((id) => [id, []]));
  rows.forEach((r) => map[Number(r.memberId)].push({ id: Number(r.id), kind: r.kind as PhotoKind }));

  return map;
}

/** 관리자가 사진을 볼 때 쓴다. 소유자를 따지지 않는다. 호출 전에 관리자 확인이 필요하다. */
export async function findPhotoById(photoId: number): Promise<{ fileKey: string; mime: string; kind: string } | null> {
  return prisma.memberPhoto.findUnique({ where: { id: photoId }, select: { fileKey: true, mime: true, kind: true } });
}

/** 프로필 사진 한 종류의 새 구성. layout 은 최종 순서이고, 숫자는 그대로 두는 기존 사진 id, null 은 새로 올린 사진(added 에 올린 순서대로)이다. */
export interface PhotoPlan {
  kind:   PhotoKind;
  layout: (number | null)[];
  added:  PhotoToSave[];
}

/**
 * 프로필 사진을 바뀐 것만 반영한다. 빠진 사진은 지우고, 새 사진은 추가하고, 남은 사진은 순서가 달라진 것만 sort_order 를 바꾼다.
 * (member_id, kind, sort_order) 가 유일해서, 순서가 바뀌는 사진은 먼저 음수로 비켜 둔 뒤 새 사진을 넣고 최종 순서로 옮긴다.
 * 지운 사진의 파일 키를 돌려주면 호출한 쪽이 저장소에서 파일을 지운다. 내 사진이 아닌 id 가 섞여 있으면 "invalid".
 */
export async function applyPhotoPlans(memberId: number, plans: PhotoPlan[]): Promise<string[] | "invalid"> {
  return prisma.$transaction(async (tx) => {
    const removedKeys: string[] = [];

    for (const plan of plans) {
      const existing = await tx.memberPhoto.findMany({ where: { memberId, kind: plan.kind } });
      const kept     = plan.layout.filter((id): id is number => id !== null);
      const valid    = new Set(kept).size === kept.length
        && kept.every((id) => existing.some((e) => Number(e.id) === id))
        && plan.layout.length - kept.length === plan.added.length;
      if (!valid) {
        return "invalid" as const;
      }

      const removed = existing.filter((e) => !kept.includes(Number(e.id)));
      await tx.memberPhoto.deleteMany({ where: { id: { in: removed.map((e) => e.id) } } });
      removedKeys.push(...removed.map((e) => e.fileKey));

      // 순서가 달라진 기존 사진만 옮긴다.
      const moves = plan.layout.flatMap((id, index) => {
        const row = id === null ? undefined : existing.find((e) => Number(e.id) === id);

        return row && row.sortOrder !== index + 1 ? [{ id: row.id, sortOrder: index + 1 }] : [];
      });
      for (const move of moves) {
        await tx.memberPhoto.update({ where: { id: move.id }, data: { sortOrder: -move.sortOrder } });
      }

      let next = 0;
      for (const [index, id] of plan.layout.entries()) {
        if (id === null) {
          await tx.memberPhoto.create({ data: { memberId, ...plan.added[next++], sortOrder: index + 1 } });
        }
      }

      for (const move of moves) {
        await tx.memberPhoto.update({ where: { id: move.id }, data: { sortOrder: move.sortOrder } });
      }
    }

    return removedKeys;
  });
}
