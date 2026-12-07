import { NextRequest, NextResponse } from "next/server";
import { connectWorkdayDB } from "../../_lib/workdayDb";
import { requireWorkdayAdmin } from "../../_lib/adminAuth";
import { getEmployeeModel } from "../../_models/Employee";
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

    if (typeof body?.name === "string" && body.name.trim()) {
      update.name = body.name.trim();
    }
    if (body?.role === "cashier" || body?.role === "shipper") {
      update.role = body.role;
    }
    if (typeof body?.phone === "string") {
      update.phone = body.phone.trim();
    }
    if (typeof body?.isActive === "boolean") {
      update.isActive = body.isActive;
    }

    const conn = await connectWorkdayDB();
    const Employee = getEmployeeModel(conn);
    const updated = await Employee.findByIdAndUpdate(id, update, {
      new: true,
    }).lean();

    if (!updated) {
      return NextResponse.json(
        { error: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/workday/employees/[id] error:", error);
    return NextResponse.json(
      { error: "Không thể cập nhật nhân viên." },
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
    const Employee = getEmployeeModel(conn);
    const WorkAssignment = getWorkAssignmentModel(conn);

    const deleted = await Employee.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json(
        { error: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    await WorkAssignment.deleteMany({ employeeId: id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workday/employees/[id] error:", error);
    return NextResponse.json(
      { error: "Không thể xóa nhân viên." },
      { status: 500 }
    );
  }
}
