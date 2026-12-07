import { NextRequest, NextResponse } from "next/server";
import { connectWorkdayDB } from "../_lib/workdayDb";
import { requireWorkdayAdmin } from "../_lib/adminAuth";
import { getShiftModel } from "../_models/Shift";

export async function GET(req: NextRequest) {
  const authError = requireWorkdayAdmin(req);
  if (authError) return authError;

  try {
    const conn = await connectWorkdayDB();
    const Shift = getShiftModel(conn);
    const shifts = await Shift.find().sort({ startTime: 1 }).lean();
    return NextResponse.json(shifts);
  } catch (error) {
    console.error("GET /api/workday/shifts error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách ca làm việc." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authError = requireWorkdayAdmin(req);
  if (authError) return authError;

  try {
    const body = await req.json();
    const startTime = String(body?.startTime ?? "").trim();
    const endTime = String(body?.endTime ?? "").trim();
    const color = String(body?.color ?? "#0284c7").trim() || "#0284c7";

    if (!startTime || !endTime) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ giờ bắt đầu và giờ kết thúc." },
        { status: 400 }
      );
    }

    const conn = await connectWorkdayDB();
    const Shift = getShiftModel(conn);
    const created = await Shift.create({ startTime, endTime, color });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/workday/shifts error:", error);
    return NextResponse.json(
      { error: "Không thể tạo ca làm việc." },
      { status: 500 }
    );
  }
}
