import { NextRequest, NextResponse } from "next/server";
import { connectWorkdayDB } from "../_lib/workdayDb";
import { requireWorkdayAdmin } from "../_lib/adminAuth";
import { getWorkAssignmentModel } from "../_models/WorkAssignment";
import { getShiftModel } from "../_models/Shift";
import { getEmployeeModel } from "../_models/Employee";

function isTimeOverlapping(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA < endB && startB < endA;
}

export async function POST(req: NextRequest) {
  const authError = requireWorkdayAdmin(req);
  if (authError) return authError;

  try {
    const body = await req.json();
    const weekStart = String(body?.weekStart ?? "").trim();
    const date = String(body?.date ?? "").trim();
    const branch = body?.branch;
    const shiftId = String(body?.shiftId ?? "").trim();
    const employeeId = String(body?.employeeId ?? "").trim();

    if (
      !weekStart ||
      !date ||
      (branch !== "Sala" && branch !== "Diamond") ||
      !shiftId ||
      !employeeId
    ) {
      return NextResponse.json(
        { error: "Thiếu thông tin xếp ca hợp lệ." },
        { status: 400 }
      );
    }

    const conn = await connectWorkdayDB();
    const WorkAssignment = getWorkAssignmentModel(conn);
    const Shift = getShiftModel(conn);
    const Employee = getEmployeeModel(conn);

    const employee = await Employee.findById(employeeId).lean();
    if (!employee) {
      return NextResponse.json(
        { error: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    const isShipper = employee.role === "shipper";

    const existing = await WorkAssignment.findOne(
      isShipper
        ? { date, shiftId, employeeId }
        : { date, branch, shiftId, employeeId }
    );

    if (existing) {
      await WorkAssignment.deleteOne({ _id: existing._id });
      return NextResponse.json({ action: "removed", id: String(existing._id) });
    }

    const targetShift = await Shift.findById(shiftId).lean();
    if (!targetShift) {
      return NextResponse.json(
        { error: "Không tìm thấy ca làm việc." },
        { status: 404 }
      );
    }

    const sameDayAssignments = await WorkAssignment.find({
      date,
      employeeId,
    }).lean();

    if (sameDayAssignments.length > 0) {
      const otherShiftIds = sameDayAssignments.map((a) => a.shiftId);
      const otherShifts = await Shift.find({
        _id: { $in: otherShiftIds },
      }).lean();
      const shiftMap = new Map(otherShifts.map((s) => [String(s._id), s]));

      for (const other of sameDayAssignments) {
        const otherShift = shiftMap.get(String(other.shiftId));
        if (!otherShift) continue;

        if (
          isTimeOverlapping(
            targetShift.startTime,
            targetShift.endTime,
            otherShift.startTime,
            otherShift.endTime
          )
        ) {
          return NextResponse.json(
            {
              error: isShipper
                ? `Trùng giờ làm việc: shipper đã có ca ${otherShift.startTime}-${otherShift.endTime}.`
                : `Trùng giờ làm việc: nhân viên đã có ca ${otherShift.startTime}-${otherShift.endTime} tại chi nhánh ${other.branch}.`,
            },
            { status: 409 }
          );
        }
      }
    }

    const created = await WorkAssignment.create({
      weekStart,
      date,
      branch,
      shiftId,
      employeeId,
    });
    return NextResponse.json({ action: "added", assignment: created });
  } catch (error) {
    console.error("POST /api/workday/assignments error:", error);
    return NextResponse.json(
      { error: "Không thể cập nhật lịch làm việc." },
      { status: 500 }
    );
  }
}
