"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminAlert, AdminConfirm, AdminDialog } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { DetailPageArtwork, type DetailPlan } from "@/features/marketing/components/DetailPageArtwork";
import {
  DETAIL_LIMITS,
  DETAIL_MAX_PARTS,
  DETAIL_PLATFORM_KEYS,
  type DetailOption,
  DETAIL_PLATFORMS,
  DETAIL_EXPORT_WIDTH,
  DETAIL_SCALE,
  DETAIL_WIDTH,
  sanitizeDetailHtml,
  packSections,
  splitSections,
  type DetailPlatform,
} from "@/features/marketing/domain/detail-page";
import { formatDateTime } from "@/shared/lib/format-date";
import { safeScale, toPngUnderLimit, capturePart, splitTall, download, nextPaint } from "@/features/marketing/lib/detail-capture";
import { DetailPriceEditor } from "@/features/marketing/components/DetailPriceEditor";
import { DetailTextBuilder } from "@/features/marketing/components/DetailTextBuilder";
import { MenuButton } from "@/features/marketing/components/DetailMenuButton";
import { SAVE_SORTS, usePreviewFit, useSaveList, type SaveSort } from "@/features/marketing/components/use-detail-builder";

/**
 * 상세페이지 편집·저장·다운로드(rotable 관리자 상세페이지와 같은 흐름).
 * - 기본 틀: 숨겨 둔 DetailPageArtwork(서비스 상수·소개권으로 그림)의 HTML 을 가져온다.
 * - 편집: [미리보기에서 바로 편집]은 글자를 직접 고치고, [HTML 편집]은 코드를 고친다. 두 탭이 같은 HTML 하나를 고친다.
 * - 저장: 이름을 붙여 marketing_detail_pages 에 저장하고, 저장 목록에서 다시 불러온다. 주소에 ?saveId 가 남아 새로고침해도 이어서 편집한다.
 * - 다운로드: 섹션(data-dp-section) 경계에서 장을 나눠(프립은 장당 세로 sliceHeight 이하, 문토는 최대 DETAIL_MAX_PARTS 장) 전부 또는 원하는 장만 내려받는다.
 */
export function DetailPageBuilder({ initialPlatform, initialSaveId, plans, prefItems, fripOptions, year, lifetimePrice }: { initialPlatform: DetailPlatform; initialSaveId: number | null; plans: DetailPlan[]; prefItems: string[]; fripOptions: DetailOption[]; year: number; lifetimePrice: number }) {
  const templateRef                       = useRef<HTMLDivElement>(null);
  const { frameRef, previewRef, fit, previewHeight } = usePreviewFit();
  const fromPreview                       = useRef(false); // 미리보기에서 고친 변경이면 미리보기를 다시 그리지 않는다(커서 유지)
  const [platform, setPlatform]           = useState<DetailPlatform>(initialPlatform);
  const [html, setHtml]                   = useState("");
  const [save, setSave]                   = useState<{ id: number; title: string } | null>(null);
  const [dirty, setDirty]                 = useState(false);
  const [tab, setTab]                     = useState<"preview" | "html">("preview");
  const [templateTick, setTemplateTick]   = useState(initialSaveId === null ? 1 : 0); // 올리면 기본 틀을 다시 불러온다
  const cleanReload                       = useRef(false);                            // 플랫폼을 바꿔 기본 틀을 다시 불러오는 경우: 고친 내용이 없으므로 "저장 안 됨"으로 보지 않는다
  const [busy, setBusy]                   = useState("");                             // 진행 중 문구. 비어 있으면 한가함
  const [notice, setNotice]               = useState("");
  const [error, setError]                 = useState<string | null>(null);
  const [nameDialog, setNameDialog]       = useState<{ asNew: boolean; value: string } | null>(null);
  const [discard, setDiscard]             = useState<(() => void) | null>(null);     // 저장하지 않은 내용을 버리고 할 일
  const [options, setOptions]         = useState(fripOptions);                  // 프립 옵션 가격(DB 값). 가격을 저장하면 새 값으로 바뀐다

  // 평생소개권 임시 가격: 이 화면의 그림·글에만 쓰고 저장하지 않는다(새로고침하면 결제 설정 가격으로 돌아간다). null = 결제 설정 가격(ticket_plans.price)
  const [tempLifetime, setTempLifetime] = useState<number | null>(null);
  const shownLifetime = tempLifetime ?? lifetimePrice;
  const shownOptions  = options.map((o) => (o.lifetime ? { ...o, price: shownLifetime } : o));
  const [pick, setPick]                   = useState<{ labels: string[]; value: number } | null>(null);

  // 저장 목록. 지금 편집 중인 저장본을 지우면 새 저장본으로 본다.
  const list = useSaveList({
    setBusy,
    onError:   setError,
    onRemoved: (id) => {
      if (save?.id === id) {
        setSave(null);
        setDirty(true);
      }
    },
  });
  const { close: closeSaves } = list;

  // 기본 틀 불러오기. 같은 커밋에서 플랫폼이 바뀌었어도 숨긴 틀은 이미 새 플랫폼으로 그려져 있다.
  useEffect(() => {
    if (templateTick > 0 && templateRef.current !== null) {
      setHtml(templateRef.current.innerHTML);
      setDirty(templateTick > 1 && !cleanReload.current);
      cleanReload.current = false;
    }
  }, [templateTick]);

  // HTML 탭·불러오기로 바뀐 내용을 미리보기에 그린다.
  useEffect(() => {
    if (fromPreview.current) {
      fromPreview.current = false;
    } else if (previewRef.current !== null) {
      previewRef.current.innerHTML = sanitizeDetailHtml(html);
    }
  }, [html, previewRef]); // previewRef 는 훅이 만든 같은 ref 라 바뀌지 않는다

  // 주소에 플랫폼·저장본을 남겨 새로고침해도 이어서 편집한다.
  useEffect(() => {
    window.history.replaceState(null, "", `?platform=${platform}${save ? `&saveId=${save.id}` : ""}`);
  }, [platform, save]);

  const loadSave = useCallback(async (id: number) => {
    setBusy("불러오는 중…");
    try {
      const res = await adminRequest<{ id: number; platform: DetailPlatform; title: string; html: string }>(`/api/admin/detail-pages/${id}`, { fallback: "요청을 처리하지 못했어요." });
      if (!res.ok || res.data === null) {
        setError(res.message);

        return;
      }
      setPlatform(res.data.platform);
      setHtml(res.data.html);
      setSave({ id: res.data.id, title: res.data.title });
      setDirty(false);
      closeSaves();
      setNotice(`"${res.data.title}"을 불러왔어요.`);
    } finally {
      setBusy("");
    }
  }, [closeSaves]);

  // 주소의 ?saveId 저장본을 처음 한 번 불러온다(첫 화면을 그린 뒤 요청한다).
  useEffect(() => {
    if (initialSaveId === null) {
      return;
    }
    const timer = setTimeout(() => void loadSave(initialSaveId), 0);

    return () => clearTimeout(timer);
  }, [initialSaveId, loadSave]);

  /** 저장하지 않은 내용이 있으면 먼저 물어본다. */
  const guard = (action: () => void) => (dirty ? setDiscard(() => action) : action());

  function onPreviewInput() {
    if (previewRef.current !== null) {
      fromPreview.current = true;
      setHtml(previewRef.current.innerHTML);
      setDirty(true);
    }
  }

  function changePlatform(next: DetailPlatform) {
    setPlatform(next);
    // 아직 고치지 않은 기본 틀이면 새 플랫폼 문구로 다시 불러온다. 고친 내용·저장본은 그대로 둔다(저장할 때 이 플랫폼으로 저장).
    if (!dirty && save === null) {
      cleanReload.current = true;
      setTemplateTick((n) => n + 1);
    } else {
      setDirty(true);
    }
  }

  async function submitSave(asNew: boolean, title: string) {
    setBusy("저장하는 중…");
    try {
      const target = asNew || save === null ? null : save.id;
      const res    = await adminRequest<{ id: number }>(target === null ? "/api/admin/detail-pages" : `/api/admin/detail-pages/${target}`, {
        method:   target === null ? "POST" : "PUT",
        json:     { platform, title, html },
        fallback: "요청을 처리하지 못했어요.",
      });
      if (!res.ok || res.data === null) {
        setError(res.message);

        return;
      }
      setSave({ id: res.data.id, title });
      setDirty(false);
      setNameDialog(null);
      setNotice(`"${title}"으로 저장했어요 · ${formatDateTime(new Date())}`);
    } finally {
      setBusy("");
    }
  }

  /** 미리보기의 섹션과 장 나누기. 탭이 HTML 이면 미리보기로 바꾼 뒤 잰다. root 는 그림의 바깥 틀(.dp-root, 없으면 미리보기 자체). */
  async function measure(): Promise<{ root: HTMLElement; sections: HTMLElement[]; groups: [number, number][] } | null> {
    setTab("preview");
    await nextPaint();
    const preview = previewRef.current;
    if (preview === null) {
      return null;
    }

    const root     = preview.querySelector<HTMLElement>(".dp-root") ?? preview;
    const marked   = [...root.querySelectorAll<HTMLElement>("[data-dp-section]")];
    const sections = marked.length > 0 ? marked : [...root.children].filter((el): el is HTMLElement => el instanceof HTMLElement);

    if (sections.length === 0) {
      return null;
    }

    // 장 나누기의 원본은 여기 한 곳이다. 구역 선택 목록과 내려받기가 같은 groups 를 쓴다(번호가 어긋나지 않게).
    const heights = sections.map((s) => s.offsetHeight);
    const slice   = DETAIL_PLATFORMS[platform].sliceHeight;

    return { root, sections, groups: slice === null ? splitSections(heights, DETAIL_MAX_PARTS) : packSections(heights, slice / DETAIL_SCALE) };
  }

  /**
   * 이미지 다운로드(무손실 PNG, 가로 DETAIL_WIDTH × DETAIL_SCALE).
   * 플랫폼에 sliceHeight 가 있으면(프립) 섹션 경계에서 묶어 한 장이 sliceHeight 를 넘지 않게 받고(구역이 바뀌는 곳에서 잘려 이어 붙여도 자연스럽다),
   * 없으면 섹션 경계에서 최대 DETAIL_MAX_PARTS 장으로 나눈다. only 는 장 번호(0부터).
   */
  async function runDownload(only: number | null) {
    setPick(null);
    const measured = await measure();
    if (measured === null) {
      setError("내려받을 내용이 없어요.");

      return;
    }

    try {
      await document.fonts.ready;
      const slice   = DETAIL_PLATFORMS[platform].sliceHeight;
      const heights = measured.sections.map((el) => el.offsetHeight);
      const groups  = measured.groups;
      const tallest = Math.max(...groups.map(([start, end]) => heights.slice(start, end).reduce((sum, h) => sum + h, 0)));
      const scale   = safeScale(DETAIL_WIDTH, tallest);

      let count = 0;
      const shrunk: string[] = []; // 10MB 를 넘어 줄인 장(장 번호와 줄인 가로 px)
      for (const [index, [start, end]] of groups.entries()) {
        if (only !== null && index !== only) {
          continue;
        }
        setBusy(`${index + 1} / ${groups.length}장 만드는 중…`);
        const canvas = await capturePart(measured.root, measured.sections.slice(start, end), scale);
        const pieces = slice === null ? [canvas] : splitTall(canvas, slice); // 섹션 하나가 한도보다 길 때만 2조각 이상
        for (const [sub, piece] of pieces.entries()) {
          count += 1;
          const name = `${String(index + 1).padStart(2, "0")}${pieces.length > 1 ? `-${sub + 1}` : ""}`; // 파일 번호 = 장 번호(원하는 장만 받아도 번호가 같다)
          const png  = await toPngUnderLimit(piece);
          if (png.width < piece.width) {
            shrunk.push(`${name}번 ${png.width}px`);
          }
          download(png.blob, `rotable-online-${platform}-${name}.png`);
          await new Promise((resolve) => setTimeout(resolve, 200)); // 여러 파일을 연달아 받을 때 브라우저가 놓치지 않게
        }
      }
      setNotice(`${count}장을 내려받았어요 · 가로 ${Math.round(DETAIL_WIDTH * scale)}px PNG${slice !== null ? ` · 장당 세로 ${slice}px 이하` : ""}${shrunk.length > 0 ? ` · 10MB 를 넘어 줄인 장: ${shrunk.join(", ")}` : ""}`);
    } catch {
      setError("이미지를 만들지 못했어요. 새로고침한 뒤 다시 시도해 주세요.");
    } finally {
      setBusy("");
    }
  }

  async function openPick() {
    const measured = await measure();
    if (measured === null) {
      setError("내려받을 내용이 없어요.");

      return;
    }

    // 장마다 첫 섹션의 제목으로 이름을 붙인다.
    const labels = measured.groups.map(([start, end], i) => {
      const titles = measured.sections.slice(start, end).map((s) => s.querySelector(".dp-title, h1, h2")?.textContent?.trim() ?? "").filter((t) => t !== "");

      return `${i + 1}번 장 · ${titles[0] ?? "내용"}${titles.length > 1 ? ` 외 ${titles.length - 1}개` : ""}`;
    });
    setPick({ labels, value: 0 });
  }

  const working     = busy !== "";
  const textOnly    = DETAIL_PLATFORMS[platform].format === "text"; // 문토: 이미지 대신 글 복사(DetailTextBuilder)
  const hasOptions  = DETAIL_PLATFORMS[platform].optionDefs !== null;     // 프립: 옵션별 판매 가격을 화면에서 고친다

  // 글 플랫폼(문토·네이버)은 이 글이 상세페이지 전부라 맨 위에, 프립은 이미지 편집 카드 아래에 둔다(이미지와 함께 올릴 글). 가격을 저장하면 글도 새 가격으로 다시 만든다(key)
  const textBuilder = <DetailTextBuilder key={`${platform}-${shownOptions.map((o) => o.price).join(",")}`} platform={platform} year={year} options={shownOptions} />;

  /** 가격을 저장했으면 기본 틀을 새 가격으로 다시 불러온다. 고친 내용·저장본이 있으면 그대로 두고 안내만 한다(저장본에는 예전 가격이 그려져 있다). */
  function onPricesSaved(next: DetailOption[]) {
    setOptions(next);
    reloadWithPrices("가격을 저장했어요");
  }

  /** 평생소개권 임시 가격을 바꾸거나(price) 되돌린다(null). 저장하지 않고 기본 틀만 새 가격으로 다시 그린다. */
  function onTempLifetime(price: number | null) {
    setTempLifetime(price);
    reloadWithPrices(price === null ? "평생소개권 가격을 결제 설정 가격으로 되돌렸어요" : "평생소개권 임시 가격을 적용했어요");
  }

  /** 바뀐 가격으로 기본 틀을 다시 불러온다. 고친 내용·저장본이 있으면 그대로 두고 안내만 한다(저장본에는 예전 가격이 그려져 있다). */
  function reloadWithPrices(done: string) {
    if (!dirty && save === null) {
      cleanReload.current = true;
      setTemplateTick((n) => n + 1);
      setNotice(`${done}. 기본 틀에 반영했어요.`);
    } else {
      setNotice(`${done}. 지금 편집 중인 내용에는 예전 가격이 남아 있어요. 불러오기 ▾ → 기본 틀로 새로 를 누르면 새 가격이 들어가요.`);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body d-flex flex-column gap-3">
          {/* PC: 왼쪽 [플랫폼][상태] · 오른쪽 버튼 3개(▾ 메뉴가 오른쪽 끝에 맞춰 열려 왼쪽 메뉴에 가리지 않는다) / 모바일: 위아래로 쌓는다 */}
          <div className="adm-detail-bar">
          <div className="adm-detail-head">
            <div className="btn-group adm-detail-platform" role="group" aria-label="플랫폼">
              {DETAIL_PLATFORM_KEYS.map((key) => (
                <button key={key} type="button" className={"btn" + (key === platform ? " btn-primary" : "")} aria-pressed={key === platform} disabled={working} onClick={() => changePlatform(key)}>
                  {DETAIL_PLATFORMS[key].name}
                </button>
              ))}
            </div>
            <span className="text-secondary small text-truncate">
              {save ? <>편집 중 · <b>{save.title}</b></> : "새 작업"}
              {dirty ? <span className="badge bg-orange-lt ms-2">저장 안 됨</span> : null}
            </span>
          </div>

          {/* 버튼 3개만 꺼내고, 나머지는 각 버튼의 ▾ 메뉴에 둔다. 모바일은 3칸을 같은 폭으로. 글 플랫폼은 버튼이 필요 없다 */}
          <div className={"adm-detail-actions" + (textOnly ? " d-none" : "")}>
            <MenuButton
              label="저장"
              icon="device-floppy"
              tone="btn-primary"
              disabled={working}
              onMain={() => (save ? void submitSave(false, save.title) : setNameDialog({ asNew: true, value: "" }))}
              items={[{ icon: "bookmark-plus", label: "다른 이름으로 저장", onClick: () => setNameDialog({ asNew: true, value: save ? `${save.title} 복사` : "" }) }]}
            />
            <MenuButton
              label="불러오기"
              icon="folder-open"
              tone="btn-outline-primary"
              disabled={working}
              items={[
                { icon: "list-details", label: "저장 목록",      onClick: () => void list.open() },
                { icon: "layout-board", label: "기본 틀로 새로", onClick: () => guard(() => setTemplateTick((n) => n + 1)) },
              ]}
            />
            <MenuButton
              label="다운로드"
              icon="download"
              tone="btn-dark"
              disabled={working}
              items={[
                { icon: "photo-down", label: "전체", onClick: () => void runDownload(null) },
                { icon: "list-numbers", label: "원하는 장만", onClick: () => void openPick() },
              ]}
            />
          </div>
          </div>

          {working || notice ? (
            <div className="text-secondary small" aria-live="polite">
              {working ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />{busy}</> : notice}
            </div>
          ) : null}

          {/* 사용법은 접어 둔다 */}
          <details hidden={textOnly} className="adm-guide rounded border bg-light px-3 py-2 small">
            <summary>
              <span><i className="ti ti-help-circle me-1" aria-hidden="true" />사용 방법</span>
              <i className="ti ti-chevron-down adm-guide-chevron" aria-hidden="true" />
            </summary>
            <div className="mt-2">
              <div><b>1.</b> 처음이면 <b>불러오기 ▾ → 기본 틀로 새로</b>. 서비스 정책·소개권이 바뀌면 기본 틀에 바로 반영돼요.</div>
              <div><b>2.</b> <b>미리보기</b> 탭에서 글자를 눌러 고치거나, <b>HTML</b> 탭에서 코드를 고쳐요.</div>
              <div><b>3.</b> <b>저장</b>은 편집 중인 저장본을 덮어써요. 새 버전은 <b>저장 ▾ → 다른 이름으로 저장</b>.</div>
              <div><b>4.</b> 가로 {DETAIL_EXPORT_WIDTH}px 무손실 PNG 로 내려받아요. 섹션(<code>data-dp-section</code>) 경계에서 높이가 고르게 최대 {DETAIL_MAX_PARTS}장으로 나눠, 구역이 바뀌는 곳에서만 잘려요. 장이 짧을수록 해상도를 줄이지 않고 그대로 저장돼요.</div>
            </div>
          </details>
        </div>
      </div>

      {hasOptions ? <DetailPriceEditor key={platform} platform={platform} platformName={DETAIL_PLATFORMS[platform].name} options={options} disabled={working} onSaved={onPricesSaved} onError={setError} lifetimePrice={lifetimePrice} tempLifetime={tempLifetime} onTempLifetime={onTempLifetime} /> : null}

      {textOnly ? textBuilder : null}

      {/* 그림 편집 카드. 글 플랫폼에서는 숨기기만 한다(그림 편집 상태를 잃지 않게) */}
      <div className={"card" + (textOnly ? " d-none" : "")}>
        <div className="card-header">
          <ul className="nav nav-tabs card-header-tabs">
            <li className="nav-item">
              <button type="button" className={"nav-link" + (tab === "preview" ? " active" : "")} onClick={() => setTab("preview")}>
                <i className="ti ti-eye me-1" aria-hidden="true" />미리보기<span className="d-none d-sm-inline">에서 바로 편집</span>
              </button>
            </li>
            <li className="nav-item">
              <button type="button" className={"nav-link" + (tab === "html" ? " active" : "")} onClick={() => setTab("html")}>
                <i className="ti ti-code me-1" aria-hidden="true" />HTML<span className="d-none d-sm-inline"> 편집</span>
              </button>
            </li>
          </ul>
        </div>
        <div className="card-body">
          {/* 두 탭을 모두 그려 두고 숨기기만 한다(미리보기를 다시 만들면 편집 중인 커서가 사라진다) */}
          {/* 그림은 폭 DETAIL_WIDTH 고정. 카드가 그보다 좁으면(모바일) 화면 폭에 맞게 줄여 보여 준다. 내려받는 이미지는 원래 크기다 */}
          <div ref={frameRef} className={"dp-preview" + (tab === "preview" ? "" : " d-none")} style={{ height: fit < 1 ? previewHeight * fit : undefined }}>
            <div
              ref={previewRef}
              className="dp-editable"
              style={{ width: DETAIL_WIDTH, margin: fit < 1 ? 0 : "0 auto", transform: fit < 1 ? `scale(${fit})` : undefined, transformOrigin: "top left" }}
              contentEditable
              suppressContentEditableWarning
              spellCheck={false}
              onInput={onPreviewInput}
            />
          </div>
          <div className={tab === "html" ? "" : "d-none"}>
            <textarea
              className="form-control adm-detail-code"
              value={html}
              maxLength={DETAIL_LIMITS.HTML_MAX}
              spellCheck={false}
              aria-label="상세페이지 HTML"
              onChange={(e) => {
                setHtml(e.target.value);
                setDirty(true);
              }}
            />
            <div className="text-secondary small mt-2">섹션을 나누는 기준은 <code>&lt;section data-dp-section&gt;</code> 이에요. 지우면 그 섹션이 앞 섹션과 같은 장으로 묶여요.</div>
          </div>
        </div>
      </div>

      {textOnly ? null : textBuilder}

      {/* 기본 틀의 원본. 보이지 않게 그려 두고 HTML 만 가져간다 */}
      <div ref={templateRef} hidden>
        <DetailPageArtwork data={{ platform, plans, prefItems, options: hasOptions ? shownOptions : [], lifetimePrice: shownLifetime }} />
      </div>

      {nameDialog ? (
        <AdminConfirm
          open
          title={nameDialog.asNew && save ? "다른 이름으로 저장" : "저장 이름"}
          confirmText="저장"
          busy={working}
          message={
            <input
              className="form-control mt-3"
              autoFocus
              maxLength={DETAIL_LIMITS.TITLE_MAX}
              placeholder={`예: ${DETAIL_PLATFORMS[platform].name} 평생소개권 상세페이지`}
              value={nameDialog.value}
              onChange={(e) => setNameDialog({ ...nameDialog, value: e.target.value })}
            />
          }
          onConfirm={() => (nameDialog.value.trim() === "" ? setError("저장 이름을 적어 주세요.") : void submitSave(nameDialog.asNew, nameDialog.value.trim()))}
          onClose={() => setNameDialog(null)}
        />
      ) : null}

      {list.saves !== null ? (
        <AdminDialog title="저장 목록" onClose={list.close}>
          <div className="text-start mt-3">
            <div className="d-flex justify-content-end mb-2">
              <select className="form-select form-select-sm w-auto" value={list.sort} aria-label="정렬" onChange={(e) => list.setSort(e.target.value as SaveSort)}>
                {SAVE_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            {list.sorted.length === 0 ? (
              <div className="text-center text-secondary py-4">아직 저장한 상세페이지가 없어요.</div>
            ) : (
              <div className="list-group">
                {list.sorted.map((s) => (
                  <div key={s.id} className={"list-group-item d-flex flex-wrap align-items-center gap-2" + (save?.id === s.id ? " active" : "")}>
                    <div className="flex-fill" style={{ minWidth: 0 }}>
                      <div className="fw-bold text-truncate">
                        <span className="badge bg-pink-lt me-1">{DETAIL_PLATFORMS[s.platform].name}</span>{s.title}
                      </div>
                      <div className="small text-secondary">{formatDateTime(new Date(s.updatedAt))} · {s.adminName ?? "지워진 관리자"}</div>
                    </div>
                    <button type="button" className="btn btn-sm btn-primary" disabled={working} onClick={() => guard(() => void loadSave(s.id))}>불러오기</button>
                    <button type="button" className="btn btn-sm btn-outline-danger" disabled={working} onClick={() => list.setRemoving(s)}>삭제</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </AdminDialog>
      ) : null}

      <AdminConfirm
        open={list.removing !== null}
        danger
        title="저장본을 삭제할까요?"
        message={list.removing ? `"${list.removing.title}"을 지우면 되돌릴 수 없어요.` : undefined}
        confirmText="삭제"
        busy={working}
        onConfirm={() => list.removing && void list.remove(list.removing)}
        onClose={() => list.setRemoving(null)}
      />

      <AdminConfirm
        open={discard !== null}
        title="저장하지 않은 내용이 있어요"
        message="계속하면 지금 고친 내용이 사라져요."
        confirmText="계속"
        onConfirm={() => {
          const action = discard;
          setDiscard(null);
          action?.();
        }}
        onClose={() => setDiscard(null)}
      />

      {pick ? (
        <AdminConfirm
          open
          title="내려받을 장 고르기"
          confirmText="다운로드"
          message={
            <select className="form-select mt-3" value={pick.value} aria-label="장 번호" onChange={(e) => setPick({ ...pick, value: Number(e.target.value) })}>
              {pick.labels.map((label, i) => <option key={label} value={i}>{label}</option>)}
            </select>
          }
          onConfirm={() => void runDownload(pick.value)}
          onClose={() => setPick(null)}
        />
      ) : null}

      <AdminAlert open={error !== null} tone="danger" title="확인해 주세요" message={error ?? undefined} onClose={() => setError(null)} />
    </div>
  );
}
