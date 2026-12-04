import { SvgXml } from "react-native-svg";
import { brandLogoXml } from "../theme/brandLogo";

type BrandLogoProps = {
  height?: number;
};

export function BrandLogo({ height = 40 }: BrandLogoProps) {
  return (
    <SvgXml
      accessible
      accessibilityLabel="Sazón"
      height={height}
      width={height * (562 / 216)}
      xml={brandLogoXml}
    />
  );
}
