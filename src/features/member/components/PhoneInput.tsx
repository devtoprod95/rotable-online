"use client";

import { inputClass } from "@/shared/components/form-ui";
import { LIMITS } from "@/features/member/domain/member-options";

/** 휴대폰 번호 입력. 숫자만 들어가고(붙여넣기 포함) '-' 는 입력할 수 없다. */
export function PhoneInput({ autoComplete = "tel" }: { autoComplete?: string }) {
  return (
    <input
      name="phone"
      type="tel"
      inputMode="numeric"
      autoComplete={autoComplete}
      placeholder="01012345678"
      maxLength={LIMITS.PHONE_MAX}
      required
      onInput={(e) => {
        e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
      }}
      className={inputClass}
    />
  );
}
