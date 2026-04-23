import logoUrl from "@assets/Gemini_Generated_Image_vphgvbvphgvbvphg_1776912812589.png";

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <img
      src={logoUrl}
      alt="RouteX"
      className={`${className} object-contain`}
      draggable={false}
    />
  );
}

export function LogoLockup({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dim = size === "lg" ? "h-12 w-12" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const title = size === "lg" ? "text-lg" : "text-sm";
  return (
    <div className="flex items-center gap-3">
      <LogoMark className={dim} />
      <div>
        <p className={`${title} font-semibold leading-none tracking-tight`}>RouteX</p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Smarter Routes. Stronger Supply Chains.
        </p>
      </div>
    </div>
  );
}

export { logoUrl };
