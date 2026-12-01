import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { DailyOrder } from "@/models/DailyOrder";

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const datesParam = req.nextUrl.searchParams.get("dates");
    if (!datesParam) {
      return NextResponse.json({});
    }
    const dates = datesParam.split(",").filter(Boolean);

    const results = await DailyOrder.aggregate([
      {
        $match: {
          date: { $in: dates },
          status: { $ne: "delivered" },
        },
      },
      {
        $group: {
          _id: "$date",
          count: { $sum: 1 },
        },
      },
    ]);

    const badgeMap: Record<string, number> = {};
    for (const r of results) {
      badgeMap[r._id] = r.count;
    }

    return NextResponse.json(badgeMap);
  } catch (error) {
    console.error("GET /api/orders/badges error:", error);
    return NextResponse.json({ error: "Failed to fetch badges" }, { status: 500 });
  }
}
