"use client";

import { useTranslations } from "next-intl";
import { PageVide } from "@/components/info/page-vide";
import { Button } from "@/components/ui/button";

export default function StoreError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("pages");
  return (
    <PageVide titre="errorTitle" texte="errorText">
      <Button size="2xl" variant="jaune" className="max-lg:w-full lg:min-w-70" onClick={reset}>
        {t("retry")}
      </Button>
    </PageVide>
  );
}
