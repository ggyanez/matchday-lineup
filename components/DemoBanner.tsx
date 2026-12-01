"use client";

import { useLocale } from "@/lib/i18n/LocaleContext";

export default function DemoBanner() {
  const { t } = useLocale();
  return (
    <div className="border-b border-border bg-surface px-4 py-2 text-center text-xs text-muted">
      {t("demo.banner")}
    </div>
  );
}
