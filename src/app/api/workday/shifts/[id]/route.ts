import { NextRequest, NextResponse } from "next/server";
import { connectWorkdayDB } from "../../_lib/workdayDb";
import { requireWorkdayAdmin } from "../../_lib/adminAuth";
import { getShiftModel } from "../../_models/Shift";
import { getWorkAssignmentModel } from "../../_models/WorkAssignment";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = requireWorkdayAdmin(req);
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const update: Record<string, unknown> = {};

    if (typeof body?.startTime === "string" && body.startTime.trim()) {
      update.startTime = body.startTime.trim();
    }
    if (typeof body?.endTime === "string" && body.endTime.trim()) {
      update.endTime = body.endTime.trim();
    }
    if (typeof body?.color === "string" && body.color.trim()) {
      update.color = body.color.trim();
    }

    const conn = await connectWorkdayDB();
    const Shift = getShiftModel(conn);
    const updated = await Shift.findByIdAndUpdate(id, update, {
      new: true,
    }).lean();

    if (!updated) {
      return NextResponse.json(
        { error: "Không tìm thấy ca làm việc." },
        { status: 404 }
      );
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/workday/shifts/[id] error:", error);
    return NextResponse.json(
      { error: "Không thể cập nhật ca làm việc." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = requireWorkdayAdmin(req);
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const conn = await connectWorkdayDB();
    const Shift = getShiftModel(conn);
    const WorkAssignment = getWorkAssignmentModel(conn);

    const deleted = await Shift.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json(
        { error: "Không tìm thấy ca làm việc." },
        { status: 404 }
      );
    }

    await WorkAssignment.deleteMany({ shiftId: id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workday/shifts/[id] error:", error);
    return NextResponse.json(
      { error: "Không thể xóa ca làm việc." },
      { status: 500 }
    );
  }
}
