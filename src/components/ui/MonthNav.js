import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const btn =
  "grid h-9 w-9 place-items-center rounded-lg border border-slate-300 bg-white text-slate-600";

export default function MonthNav({ basePath, label, prevMonth, nextMonth }) {
  return (
    <nav aria-label="Choose month" className="flex items-center gap-2">
      <Link href={`${basePath}?month=${prevMonth}`} aria-label="Previous month" className={cn(btn, "hover:bg-slate-50")}>
        <ChevronLeft className="h-4 w-4" />
      </Link>
      <span className="min-w-32 text-center text-sm font-medium">{label}</span>
      {nextMonth ? (
        <Link href={`${basePath}?month=${nextMonth}`} aria-label="Next month" className={cn(btn, "hover:bg-slate-50")}>
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(btn, "cursor-not-allowed opacity-40")}>
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  );
}