interface BrandLogoProps {
  inverted?: boolean;
  size?: "sm" | "md" | "lg";
}

export function BrandLogo({ inverted = false, size = "md" }: BrandLogoProps) {
  const iconDim = size === "sm" ? 26 : size === "lg" ? 36 : 30;
  const textClass =
    size === "sm"
      ? "text-[15px]"
      : size === "lg"
      ? "text-xl"
      : "text-[17px]";

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={inverted ? "rgba(255,255,255,0.12)" : "#0B1F3A"}
        />
        <path
          d="M18 7.5L26.5 11V17.4C26.5 22.8 22.9 26.8 18 28.5C13.1 26.8 9.5 22.8 9.5 17.4V11L18 7.5Z"
          stroke={inverted ? "#FFFFFF" : "#FFFFFF"}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M12.8 18H14.9L16.3 14.4L18.4 21.6L20.1 16.5L21.2 18H23.2"
          stroke={inverted ? "#93C5FD" : "#60A5FA"}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-display font-bold tracking-tight ${textClass} ${
          inverted ? "text-white" : "text-[#0B1F3A]"
        }`}
      >
        DeepFake Shield
      </span>
    </span>
  );
}
