import { NextRequest, NextResponse } from "next/server";
import { isValidLoginType, signAuthToken } from "./_lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email ?? "").trim();
    const password = String(body?.password ?? "");
    const type = body?.type;

    if (!isValidLoginType(type)) {
      return NextResponse.json(
        { ok: false, error: "Loại đăng nhập (type) không hợp lệ." },
        { status: 400 }
      );
    }

    const validEmail = process.env.PRICE_BULK_EMAIL;
    const validPassword = process.env.PRICE_BULK_PASSWORD;

    if (!validEmail || !validPassword) {
      return NextResponse.json(
        { ok: false, error: "Chưa cấu hình tài khoản đăng nhập trên server." },
        { status: 500 }
      );
    }

    if (email === validEmail && password === validPassword) {
      const token = signAuthToken(email, type);
      return NextResponse.json({ ok: true, token, type });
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
