"use client";

import { adminFetch } from "@/features/admin/lib/admin-fetch";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

/**
 * "아이디와 비밀번호 저장"을 켜고 로그인한 아이디·비밀번호. 이 브라우저의 localStorage 에 평문으로 남는다(운영자 요청).
 * 같은 PC 를 쓰는 사람이 읽을 수 있으므로, 공용 PC 에서는 체크를 끄고 로그인한다(끄고 로그인하면 지운다).
 */
const SAVED_LOGIN_KEY = "admin.login.saved";

interface SavedLogin {
  id:       string;
  password: string;
}

function readSavedLogin(): SavedLogin | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_LOGIN_KEY) ?? "null") as Partial<SavedLogin> | null;

    return typeof saved?.id === "string" && typeof saved.password === "string" ? { id: saved.id, password: saved.password } : null;
  } catch {
    return null;
  }
}

/** 로그인 실패 안내. 응답 상태(HTTP)에 따라 제목·아이콘·색을 달리해 무엇이 문제인지 바로 알아보게 한다. */
interface Failure {
  tone:    "danger" | "warning";
  icon:    string;
  title:   string;
  message: string;
  field:   "both" | "id" | "password" | null; // 빨갛게 표시할 입력칸
}

const NETWORK_FAILURE: Failure = {
  tone:    "danger",
  icon:    "wifi-off",
  title:   "서버에 연결하지 못했어요",
  message: "네트워크가 잠시 불안정해요. 잠시 후 다시 시도해 주세요.",
  field:   null,
};

function failureOf(status: number, message: string | undefined): Failure {
  if (status === 429) {
    return { tone: "warning", icon: "lock", title: "잠시 로그인이 막혔어요", message: message ?? "로그인 시도가 많아 잠시 막아 두었어요. 잠시 뒤에 다시 시도해 주세요.", field: null };
  }

  if (status === 403) {
    return { tone: "warning", icon: "ban", title: "사용할 수 없는 계정이에요", message: message ?? "정지된 관리자 계정이에요. 최고관리자에게 문의해 주세요.", field: null };
  }

  if (status === 401) {
    return { tone: "danger", icon: "alert-circle", title: "로그인하지 못했어요", message: message ?? "아이디 또는 비밀번호를 다시 확인해 주세요.", field: "both" };
  }

  if (status >= 500) {
    return { tone: "danger", icon: "server-off", title: "서버에 문제가 생겼어요", message: "잠시 후 다시 시도해 주세요. 계속되면 개발 담당자에게 알려 주세요.", field: null };
  }

  return { tone: "danger", icon: "alert-circle", title: "확인해 주세요", message: message ?? "입력한 내용을 다시 확인해 주세요.", field: null };
}

async function saveLoginCredentials(id: string, password: string) {
  const PasswordCredential = (window as Window & {
    PasswordCredential?: new (data: { id: string; password: string }) => Credential;
  }).PasswordCredential;

  if (PasswordCredential && navigator.credentials) {
    await navigator.credentials.store(new PasswordCredential({ id, password }));
  }
}

export function AdminLoginForm() {
  const passwordRef               = useRef<HTMLInputElement>(null);
  const idRef                     = useRef<HTMLInputElement>(null);
  const [failure, setFailure]     = useState<Failure | null>(null);
  const [attempt, setAttempt]     = useState(0); // 실패할 때마다 올려서 안내 상자의 흔들림 효과를 다시 보여 준다
  const [pending, setPending]     = useState(false);
  const [showPw, setShowPw]       = useState(false);
  const [capsLock, setCapsLock]   = useState(false);
  const [saveLogin, setSaveLogin] = useState(false);

  // 저장해 둔 로그인 정보가 있으면 체크박스를 켜고 아이디·비밀번호를 채운다.
  useEffect(() => {
    const saved = readSavedLogin();

    if (saved === null || idRef.current === null || passwordRef.current === null) {
      return;
    }

    setSaveLogin(true);
    idRef.current.value       = saved.id;
    passwordRef.current.value = saved.password;
  }, []);

  function fail(next: Failure) {
    setFailure(next);
    setAttempt((n) => n + 1);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form     = new FormData(event.currentTarget);
    const id       = String(form.get("id") ?? "").trim();
    const password = String(form.get("password") ?? "");

    if (id === "" || password === "") {
      fail({
        tone:    "warning",
        icon:    "info-circle",
        title:   id === "" ? "아이디를 입력해 주세요" : "비밀번호를 입력해 주세요",
        message: "아이디와 비밀번호를 모두 입력해야 로그인할 수 있어요.",
        field:   id === "" ? "id" : "password",
      });
      (id === "" ? idRef : passwordRef).current?.focus();

      return;
    }

    setFailure(null);
    setPending(true);

    try {
      const res  = await adminFetch("/api/admin/login", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ id, password }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        fail(failureOf(res.status, json?.message));
        // 틀린 비밀번호는 지우고 다시 입력할 수 있게 비밀번호 칸으로 돌아간다.
        if (passwordRef.current) {
          passwordRef.current.value = "";
          passwordRef.current.focus();
        }

        return;
      }

      if (saveLogin) {
        localStorage.setItem(SAVED_LOGIN_KEY, JSON.stringify({ id, password } satisfies SavedLogin));
        // 브라우저 비밀번호 관리자에도 저장해 둔다. 거부해도 로그인은 완료한다.
        await saveLoginCredentials(id, password).catch(() => {});
      } else {
        localStorage.removeItem(SAVED_LOGIN_KEY);
      }

      // 화면을 통째로 넘겨야 브라우저가 로그인 성공으로 보고 저장 안내를 띄운다.
      window.location.replace("/admin");

      return;
    } catch {
      fail(NETWORK_FAILURE);
    } finally {
      setPending(false);
    }
  }

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => setCapsLock(event.getModifierState("CapsLock"));

  const idInvalid = failure?.field === "both" || failure?.field === "id";
  const pwInvalid = failure?.field === "both" || failure?.field === "password";

  return (
    <form method="post" onSubmit={onSubmit} className="adm-login-card card" autoComplete="on" noValidate>
      <div className="card-body p-4 p-md-5">
        <h1 className="adm-login-title">운영진 로그인</h1>
        <p className="text-secondary text-center mb-4">허가된 관리자만 들어올 수 있어요.</p>

        {failure ? (
          <div key={attempt} className={`alert alert-${failure.tone} adm-login-alert d-flex align-items-start gap-2`} role="alert">
            <i className={`ti ti-${failure.icon} fs-2 flex-none`} />
            <div>
              <div className="fw-bold">{failure.title}</div>
              <div>{failure.message}</div>
            </div>
          </div>
        ) : null}

        <div className="mb-3">
          <label htmlFor="admin-id" className="form-label">아이디</label>
          <div className="input-icon">
            <span className="input-icon-addon"><i className="ti ti-user" /></span>
            <input
              ref={idRef}
              id="admin-id"
              name="id"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
              disabled={pending}
              placeholder="아이디"
              aria-invalid={idInvalid}
              className={"form-control" + (idInvalid ? " is-invalid" : "")}
              onChange={() => failure?.field && setFailure(null)}
            />
          </div>
        </div>

        <div className="mb-2">
          <label htmlFor="admin-password" className="form-label">비밀번호</label>
          <div className="input-group input-group-flat">
            <span className="input-group-text"><i className="ti ti-lock" /></span>
            <input
              ref={passwordRef}
              id="admin-password"
              name="password"
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              disabled={pending}
              placeholder="비밀번호"
              aria-invalid={pwInvalid}
              className={"form-control" + (pwInvalid ? " is-invalid" : "")}
              onKeyUp={onKey}
              onKeyDown={onKey}
              onBlur={() => setCapsLock(false)}
              onChange={() => failure?.field && setFailure(null)}
            />
            <span className="input-group-text">
              <button type="button" className="link-secondary border-0 bg-transparent p-0" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "비밀번호 숨기기" : "비밀번호 보기"} title={showPw ? "비밀번호 숨기기" : "비밀번호 보기"}>
                <i className={`ti ti-${showPw ? "eye-off" : "eye"}`} />
              </button>
            </span>
          </div>
        </div>

        <div className="adm-login-hint text-warning-emphasis" aria-live="polite">
          {capsLock ? (
            <>
              <i className="ti ti-letter-case-upper me-1" />
              Caps Lock 이 켜져 있어요.
            </>
          ) : null}
        </div>

        <div className="mb-3">
          <label className="form-check mb-1">
            <input
              type="checkbox"
              className="form-check-input"
              checked={saveLogin}
              disabled={pending}
              aria-describedby="admin-save-login-help"
              onChange={(event) => setSaveLogin(event.target.checked)}
            />
            <span className="form-check-label">아이디와 비밀번호 저장</span>
          </label>
          <div id="admin-save-login-help" className="text-secondary small">이 브라우저에 저장돼요. 공용 PC 에서는 체크하지 마세요.</div>
        </div>

        <button type="submit" disabled={pending} className="btn btn-primary btn-lg w-100 mt-2">
          {pending ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
              확인하는 중…
            </>
          ) : (
            "로그인"
          )}
        </button>
      </div>
    </form>
  );
}
