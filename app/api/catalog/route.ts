import { NextResponse } from "next/server";

const CATALOG_URL = "https://5pm.nyc/bars.json";

export const dynamic = "force-static";

export async function GET() {
  try {
    const response = await fetch(CATALOG_URL, {
      headers: {
        accept: "application/json",
        "user-agent": "HappyHourRoulette/2.0",
      },
      next: { revalidate: 21600 },
    });

    if (!response.ok) {
      throw new Error(`5PM NYC returned ${response.status}`);
    }

    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length < 1000) {
      throw new Error("5PM NYC returned an unexpected catalog");
    }

    return NextResponse.json(rows, {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400",
        "X-Catalog-Source": "5pm.nyc",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "The live catalog is temporarily unavailable." },
      { status: 502 },
    );
  }
}
