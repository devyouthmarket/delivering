import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email ?? "").trim();
    const password = String(body?.password ?? "");

    const validEmail = process.env.PRICE_BULK_EMAIL!
    const validPassword = process.env.PRICE_BULK_PASSWORD!

    if (!validEmail || !validPassword) {
      return NextResponse.json(
        { ok: false, error: "Chưa cấu hình tài khoản đăng nhập trên server." },
        { status: 500 }
      );
    }

    if (email === validEmail && password === validPassword) {
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { ok: false, error: "Email hoặc mật khẩu không đúng." },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Yêu cầu không hợp lệ." },
      { status: 400 }
    );
  }
}
