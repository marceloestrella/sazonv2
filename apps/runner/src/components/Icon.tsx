import Svg, { Circle, Line, Path, Polyline, Rect } from "react-native-svg";
import { colors } from "../theme/colors";

export type IconName =
  | "list"
  | "bell"
  | "grid"
  | "user"
  | "chevron-left"
  | "refresh"
  | "eye"
  | "eye-off"
  | "check"
  | "clock";

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
};

export function Icon({ name, size = 22, color = colors.text }: IconProps) {
  const common = {
    fill: "none",
    stroke: color,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8
  };

  return (
    <Svg accessible={false} height={size} viewBox="0 0 24 24" width={size}>
      {name === "list" ? <>
        <Line {...common} x1="8" x2="20" y1="6" y2="6" />
        <Line {...common} x1="8" x2="20" y1="12" y2="12" />
        <Line {...common} x1="8" x2="20" y1="18" y2="18" />
        <Circle {...common} cx="4" cy="6" r=".7" />
        <Circle {...common} cx="4" cy="12" r=".7" />
        <Circle {...common} cx="4" cy="18" r=".7" />
      </> : null}
      {name === "bell" ? <>
        <Path {...common} d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <Path {...common} d="M10 21h4" />
      </> : null}
      {name === "grid" ? <>
        <Rect {...common} height="7" rx="1.5" width="7" x="3" y="3" />
        <Rect {...common} height="7" rx="1.5" width="7" x="14" y="3" />
        <Rect {...common} height="7" rx="1.5" width="7" x="3" y="14" />
        <Rect {...common} height="7" rx="1.5" width="7" x="14" y="14" />
      </> : null}
      {name === "user" ? <>
        <Circle {...common} cx="12" cy="8" r="4" />
        <Path {...common} d="M4 21a8 8 0 0 1 16 0" />
      </> : null}
      {name === "chevron-left" ? <Polyline {...common} points="15 18 9 12 15 6" /> : null}
      {name === "refresh" ? <>
        <Path {...common} d="M20 7v5h-5" />
        <Path {...common} d="M4 17v-5h5" />
        <Path {...common} d="M5.6 9A7 7 0 0 1 18 6l2 2" />
        <Path {...common} d="M18.4 15A7 7 0 0 1 6 18l-2-2" />
      </> : null}
      {name === "eye" ? <>
        <Path {...common} d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <Circle {...common} cx="12" cy="12" r="3" />
      </> : null}
      {name === "eye-off" ? <>
        <Path {...common} d="M3 3l18 18" />
        <Path {...common} d="M10.6 5.2A10 10 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3 4" />
        <Path {...common} d="M6.2 6.3C3.5 8.1 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4-.8" />
        <Path {...common} d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      </> : null}
      {name === "check" ? <Polyline {...common} points="5 12 10 17 20 7" /> : null}
      {name === "clock" ? <>
        <Circle {...common} cx="12" cy="12" r="9" />
        <Path {...common} d="M12 7v5l3 2" />
      </> : null}
    </Svg>
  );
}
