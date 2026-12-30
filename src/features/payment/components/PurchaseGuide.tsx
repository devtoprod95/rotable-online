"use client";

import { useState } from "react";
import { secondaryButtonClass, primaryButtonClass } from "@/shared/components/form-ui";
import { ConfirmModal } from "@/shared/components/ui/Modal";
import { PAY_METHOD, PAY_METHODS, formatPrice } from "@/features/payment/domain/payment";
import { KAKAO_SUPPORT_URL } from "@/features/site/domain/site";
import { copyText } from "@/shared/lib/copy-text";

export interface BankInfo {
  name:    string;
  account: string;
  holder:  string;
}

type Guide = "bank" | "frip" | null;

/**
 * 소개권·매칭권 구매 안내 버튼 두 개([프립] [계좌이체], 50%씩). 주문이나 요청을 저장하지 않고 안내 모달만 보여 준다.
 * - 계좌이체: 입금 계좌·금액을 알려 주고, 입금 뒤 카카오톡 오픈채팅에 입금자명과 구매한 상품만 남기게 한다.
 * - 프립: 과정을 알린 뒤 [프립으로 이동]을 누르면 프립을 새 창으로 연다. 구매 뒤 리뷰 인증을 오픈채팅에 남기게 한다.
 * 운영진이 오픈채팅에서 확인하면 소개권·매칭권을 지급하고, 회원은 주문 내역에서 확인한다.
 * amount 가 0 이면 계좌이체 버튼을, fripUrl 이 비어 있으면 프립 버튼을 보여 주지 않는다. product 는 구매할 상품 이름이다.
 */
export function PurchaseGuide({ product, amount, bank, fripUrl }: { product: string; amount: number; bank: BankInfo; fripUrl: string }) {
  const [guide, setGuide]   = useState<Guide>(null);
  const [copied, setCopied] = useState(false);
  const hasBank           = amount > 0;
  const hasFrip           = fripUrl !== "";
  const close             = () => setGuide(null);

  const openChat = () => {
    window.open(KAKAO_SUPPORT_URL, "_blank", "noopener,noreferrer");
    close();
  };
  const openFrip = () => {
    window.open(fripUrl, "_blank", "noopener,noreferrer");
    close();
  };

  const bankReady = bank.name !== "" && bank.account !== "";

  async function copyAccount() {
    await copyText(bank.account.replace(/[^0-9-]/g, "")).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const bankText = (
    <>
      {`${product}\n금액 ${formatPrice(amount)}\n\n`}
      {bankReady ? (
        <>
          {`입금 계좌\n${bank.name} ${bank.account}\n예금주 ${bank.holder}\n`}
          <button type="button" onClick={copyAccount} className="mt-2 rounded-xl border border-brand-300 bg-brand-50 px-3 py-1.5 text-sm font-bold text-brand-700 active:scale-[0.98]">
            {copied ? "복사했어요 ✓" : "계좌번호 복사"}
          </button>
        </>
      ) : "입금 계좌를 준비하고 있어요. 카카오톡 오픈채팅으로 문의해 주세요."}
      {"\n\n1. 위 계좌로 입금해 주세요.\n2. 입금 뒤 카카오톡 오픈채팅에 입금자명과 구매한 상품을 남겨 주세요.\n3. 운영진이 확인하면 바로 드려요. 주문 내역에서 확인할 수 있어요."}
    </>
  );
  const fripText = [
    `${product}`,
    "",
    "1. 프립으로 이동해 위 상품에 맞는 옵션으로 구매해 주세요.",
    "2. 카카오톡 오픈채팅에 주문 한 상품을 남겨 주세요.",
    "3. 운영진이 확인하면 바로 드려요. 주문 내역에서 확인할 수 있어요.",
  ].join("\n");

  return (
    <>
      <ConfirmModal open={guide === "bank"} icon="🏦" title="계좌이체로 구매하기" message={bankText} confirmText="오픈채팅 열기" cancelText="닫기" onConfirm={openChat} onClose={close} />
      <ConfirmModal open={guide === "frip"} icon="🛍️" title="프립으로 구매하기" message={fripText} confirmText="프립으로 이동" cancelText="닫기" onConfirm={openFrip} onClose={close} />

      <div className={`grid gap-2 ${hasBank && hasFrip ? "grid-cols-2" : "grid-cols-1"}`}>
        {PAY_METHODS.map((method) => {
          if (method === PAY_METHOD.FRIP && hasFrip) {
            return (
              <button key={method} type="button" onClick={() => setGuide(method)} className={hasBank ? secondaryButtonClass : primaryButtonClass}>
                프립으로 구매
              </button>
            );
          }
          if (method === PAY_METHOD.BANK && hasBank) {
            return (
              <button key={method} type="button" onClick={() => setGuide(method)} className={primaryButtonClass}>
                계좌이체 · {formatPrice(amount)}
              </button>
            );
          }

          return null;
        })}
      </div>
    </>
  );
}
