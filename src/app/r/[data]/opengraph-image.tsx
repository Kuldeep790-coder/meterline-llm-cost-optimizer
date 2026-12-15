/**
 * Dynamic Open Graph image for shared reports (feature 6).
 * Shows the savings figure so the link preview itself is the pitch.
 */

import { ImageResponse } from "next/og";
import { formatUsd } from "@/lib/cost";
import { optimiseWorkload } from "@/lib/optimizer";
import { decodeReport } from "@/lib/report";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "TokenTrim LLM cost savings report";

export default async function OgImage({
  params,
}: {
  params: Promise<{ data: string }>;
}) {
  const { data } = await params;
  const lines = decodeReport(data);
  const saving = lines ? optimiseWorkload(lines).monthlySaving : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          backgroundColor: "#042f2e",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 36, color: "#5eead4" }}>
          TokenTrim by Meterline
        </div>
        <div style={{ display: "flex", fontSize: 92, fontWeight: 700, marginTop: 24 }}>
          Save {formatUsd(saving)}/month
        </div>
        <div style={{ display: "flex", fontSize: 40, marginTop: 24, color: "#ccfbf1" }}>
          on LLM APIs — cheaper models, caching, batch and routing
        </div>
      </div>
    ),
    size,
  );
}
