import { NextRequest, NextResponse } from "next/server";
import { connectWorkdayDB } from "../_lib/workdayDb";
import { requireWorkdayAdmin } from "../_lib/adminAuth";
import { getEmployeeModel } from "../_models/Employee";

export async function GET(req: NextRequest) {
  const authError = requireWorkdayAdmin(req);
  if (authError) return authError;

  try {
    const conn = await connectWorkdayDB();
    const Employee = getEmployeeModel(conn);
    const employees = await Employee.find()
      .sort({ role: 1, name: 1 })
      .lean();
    return NextResponse.json(employees);
  } catch (error) {
    console.error("GET /api/workday/employees error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách nhân viên." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authError = requireWorkdayAdmin(req);
  if (authError) return authError;

  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const role = body?.role;
    const phone = String(body?.phone ?? "").trim();

    if (!name || (role !== "cashier" && role !== "shipper")) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên và chọn loại nhân viên hợp lệ." },
        { status: 400 }
      );
    }

    const conn = await connectWorkdayDB();
    const Employee = getEmployeeModel(conn);
    const created = await Employee.create({ name, role, phone, isActive: true });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/workday/employees error:", error);
    return NextResponse.json(
      { error: "Không thể thêm nhân viên." },
      { status: 500 }
    );
  }
}
