import Link from "next/link";
import { StatusScreen } from "@/shared/components/StatusScreen";
import { primaryButtonClass } from "@/shared/components/form-ui";

/** 주소가 잘못됐거나 notFound() 가 던져졌을 때 보이는 화면. */
export default function NotFound() {
  return (
    <StatusScreen code="404" title="페이지를 찾을 수 없어요" message="주소가 바뀌었거나 없는 페이지예요. 주소를 다시 확인해 주세요.">
      <Link href="/" className={primaryButtonClass + " text-center"}>
        처음으로
      </Link>
    </StatusScreen>
  );
}
