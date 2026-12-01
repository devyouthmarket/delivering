import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Shipper } from "@/models/Shipper";

export async function GET() {
  try {
    await connectDB();
    const shippers = await Shipper.find({ active: true }).sort({ name: 1 }).lean();
    return NextResponse.json(shippers);
  } catch (error) {
    console.error("GET /api/shippers error:", error);
    return NextResponse.json({ error: "Failed to fetch shippers" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { name } = await req.json();
    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Tên shipper là bắt buộc" }, { status: 400 });
    }
    const shipper = await Shipper.findOneAndUpdate(
      { name: String(name).trim() },
      { $set: { active: true } },
      { upsert: true, new: true }
    );
    return NextResponse.json(shipper, { status: 201 });
  } catch (error) {
    console.error("POST /api/shippers error:", error);
    return NextResponse.json({ error: "Failed to create shipper" }, { status: 500 });
  }
}
