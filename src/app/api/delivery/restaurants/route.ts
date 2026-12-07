import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Restaurant } from "@/models/Restaurant";

export async function GET() {
  try {
    await connectDB();
    const restaurants = await Restaurant.find({}).sort({ name: 1 }).lean();
    return NextResponse.json(restaurants);
  } catch (error) {
    console.error("GET /api/restaurants error:", error);
    return NextResponse.json({ error: "Failed to fetch restaurants" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { name, deliveryTime = "", address = "" } = body;
    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Tên nhà hàng là bắt buộc" }, { status: 400 });
    }
    const restaurant = await Restaurant.findOneAndUpdate(
      { name: String(name).trim() },
      { $set: { deliveryTime: String(deliveryTime).trim(), address: String(address).trim() } },
      { upsert: true, new: true }
    );
    return NextResponse.json(restaurant, { status: 201 });
  } catch (error) {
    console.error("POST /api/restaurants error:", error);
    return NextResponse.json({ error: "Failed to create restaurant" }, { status: 500 });
  }
}
