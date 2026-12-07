import Image from "next/image";

export const MONO = "font-[ui-monospace,SFMono-Regular,Menlo,Consolas,monospace]";

type Props = {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Real app route shown in the frame's bar, e.g. "/student/jobs" */
  route: string;
  tone?: "light" | "dark";
  priority?: boolean;
};

/** A real product screenshot in a quiet window frame labelled with its route. */
export default function ScreenFrame({ src, width, height, alt, route, tone = "light", priority }: Props) {
  const dark = tone === "dark";
  return (
    <figure
      className={`overflow-hidden rounded-2xl border ${
        dark ? "border-white/15 bg-white/[0.06]" : "border-[#0E1430]/[0.08] bg-white"
      } shadow-[0_1px_2px_rgba(14,20,48,0.04),0_24px_48px_-24px_rgba(14,20,48,0.25)]`}
    >
      <figcaption
        className={`flex items-center gap-2 border-b px-4 py-2.5 text-xs ${MONO} ${
          dark ? "border-white/10 text-convolvulus/55" : "border-[#0E1430]/[0.06] text-[#5F6478]"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dark ? "bg-convolvulus/40" : "bg-[#0E1430]/25"}`} />
        interview-agent.rademics.ai{route}
      </figcaption>
      <Image
        src={src}
        width={width}
        height={height}
        alt={alt}
        priority={priority}
        sizes="(min-width: 1280px) 680px, (min-width: 1024px) 56vw, 100vw"
        className="block h-auto w-full"
      />
    </figure>
  );
}
