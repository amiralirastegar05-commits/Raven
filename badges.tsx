import { useLang } from "./i18n";
import { Icon } from "./icons";
const names = new Set<string>();
export function isCreator(_name?:string|null){return false}
export const useIsCreator = isCreator;
export const useCreatorSet = ()=>names;
export function CreatorBadge({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const lang = useLang();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-[3px] rounded-full align-middle ${className}`}
      style={{
        background: "linear-gradient(180deg,#ffe9a3,#f5b301)",
        border: "1px solid rgba(120,70,0,.85)",
        boxShadow: "0 1px 0 rgba(255,255,255,.7) inset, 0 1px 3px rgba(0,0,0,.5)",
        color: "#3a1d00",
        paddingInline: compact ? 2 : 4,
        paddingBlock: 0,
        lineHeight: 1.25,
      }}
      title={lang === "fa" ? "سازنده‌ی بازی" : "Game creator"}
    >
      <Icon name="crown" size={compact ? 8 : 9} fill color="#3a1d00" />
      {!compact && (
        <span className="text-[8px] font-black uppercase tracking-wide">{lang === "fa" ? "سازنده" : "CREATOR"}</span>
      )}
    </span>
  );
}
