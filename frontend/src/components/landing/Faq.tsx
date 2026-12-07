import { Plus } from "lucide-react";

export type FaqItem = { q: string; a: string };

/** Accessible accordion built on native <details>, keyboard friendly by default. */
export default function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-[#0E1430]/[0.08] border-y border-[#0E1430]/[0.08]">
      {items.map((item) => (
        <details key={item.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-base md:text-lg font-medium text-[#0E1430] outline-none focus-visible:ring-2 focus-visible:ring-imperial/40 rounded-md [&::-webkit-details-marker]:hidden">
            {item.q}
            <Plus
              className="h-[18px] w-[18px] shrink-0 text-[#767C92] transition-transform duration-200 group-open:rotate-45"
              strokeWidth={1.5}
            />
          </summary>
          <p className="max-w-3xl pb-6 pr-10 text-[15px] md:text-base leading-relaxed text-[#4B5168]">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
