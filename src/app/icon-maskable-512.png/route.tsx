import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function GET() {
  const logo = await readFile(path.join(process.cwd(), "public/logo-com-fundo.jpeg"));
  const src = `data:image/jpeg;base64,${logo.toString("base64")}`;
  const size = 512;
  const img = Math.round(size * 0.95);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#f6f3ee", overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={img} height={img} alt="" />
      </div>
    ),
    { width: size, height: size }
  );
}
