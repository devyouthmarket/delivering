import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { DailyOrder } from "@/models/DailyOrder";


export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const date = req.nextUrl.searchParams.get("date");
    if (!date) {
      return NextResponse.json({ error: "Missing date parameter" }, { status: 400 });
    }

    const orders = await DailyOrder.find({ date }).sort({ createdAt: 1 }).lean();
    return NextResponse.json(orders);
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const {
      date,
      restaurantId,
      restaurantName,
      deliveryTime = "",
      address = "",
      branch = "Sala",
      shipper = "",
      status = "pending",
      items = [],
    } = body;

    if (!date || !restaurantName) {
      return NextResponse.json(
        { error: "Ngày và tên nhà hàng là bắt buộc" },
        { status: 400 }
      );
    }

    const order = await DailyOrder.create({
      date,
      restaurantId: restaurantId || undefined,
      restaurantName: String(restaurantName).trim(),
      deliveryTime: String(deliveryTime).trim(),
      address: String(address).trim(),
      branch,
      shipper,
      status,
      items,
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
