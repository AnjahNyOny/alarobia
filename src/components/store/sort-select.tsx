"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

const SORTS = [
  ["featured", "sortFeatured"],
  ["newest", "sortNewest"],
  ["price-asc", "sortPriceAsc"],
  ["price-desc", "sortPriceDesc"],
] as const;

export function SortSelect({ value }: { value: string }) {
  const t = useTranslations("catalog");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="relative flex items-center gap-2.5 text-base">
      <span className="font-[650] max-sm:sr-only">{t("sort")}</span>
      <select
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          next.set("sort", e.target.value);
          next.delete("page");
          router.push(`${pathname}?${next}`);
        }}
        className="field-select h-12 w-auto border-2 border-foreground bg-white pl-5 text-base font-[650]"
      >
        {SORTS.map(([key, label]) => (
          <option key={key} value={key}>
            {t(label)}
          </option>
        ))}
      </select>
    </label>
  );
}
