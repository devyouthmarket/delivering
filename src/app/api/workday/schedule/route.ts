import { NextRequest, NextResponse } from "next/server";
import { connectWorkdayDB } from "../_lib/workdayDb";
import { getEmployeeModel } from "../_models/Employee";
import { getShiftModel } from "../_models/Shift";
import { getWorkAssignmentModel } from "../_models/WorkAssignment";

export async function GET(req: NextRequest) {
  try {
    const weekStart = req.nextUrl.searchParams.get("weekStart")?.trim();
    if (!weekStart) {
      return NextResponse.json(
        { error: "Thiếu tham số weekStart (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const conn = await connectWorkdayDB();
    const Employee = getEmployeeModel(conn);
    const Shift = getShiftModel(conn);
    const WorkAssignment = getWorkAssignmentModel(conn);

    const [employees, shifts, assignments] = await Promise.all([
      Employee.find({ isActive: true }).sort({ role: 1, name: 1 }).lean(),
      Shift.find().sort({ startTime: 1 }).lean(),
      WorkAssignment.find({ weekStart }).lean(),
    ]);

    return NextResponse.json({ employees, shifts, assignments });
  } catch (error) {
    console.error("GET /api/workday/schedule error:", error);
    return NextResponse.json(
      { error: "Không thể tải lịch làm việc." },
      { status: 500 }
    );
  }
}
