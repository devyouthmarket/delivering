import { NextRequest, NextResponse } from "next/server";
import { calculateTargetPrice } from "@/lib/priceUtils";

const BASE_API_URL =
  "https://store.youthmarketvn.com/store/product?endDate&isManageStock&isOrderable&isShow&limit=1&managementSource=&page=1&productCategoryNo&regDate=&searchText=%s&startDate&storeNo&userNo=20168";
const SAVE_API_URL = "https://store.youthmarketvn.com/store/product/save";

interface ProductFile {
  fileNo: number;
  targetNo: number;
  targetType: string;
  fileName: string;
  storedFileName: string;
  fileSize: number;
  contentType: string;
  locale: string;
}

interface ProductManagement {
  source: string;
  soldByWeight: boolean;
  reviewRequired: boolean;
}

interface ProductDetail {
  productNo: number;
  productCategoryNo: number;
  storeNo: number;
  originNo: number;
  nameKr: string;
  nameVn: string;
  nameEn: string;
  barcode: string;
  price: number;
  discountRate: number;
  isOrderable: boolean;
  isShow: boolean;
  isManageStock: boolean;
  isR18: boolean;
  isRepresentative: boolean;
  regDate: string;
  file?: ProductFile | null;
  management?: ProductManagement | null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const barcode = String(body?.barcode ?? "").trim();
    const newPrice = Number(body?.newPrice ?? 0);
    const isRollback = Boolean(body?.isRollback);

    if (!barcode) {
      return NextResponse.json(
        { status: "unsynced", error: "Thiếu mã barcode" },
        { status: 400 }
      );
    }

    // Bước 1: Lấy thông tin sản phẩm & productNo theo barcode
    const lookupUrl = BASE_API_URL.replace("%s", encodeURIComponent(barcode));
    const lookupRes = await fetch(lookupUrl, {
      method: "GET",
      headers: { "User-Agent": "Mozilla/5.0" },
      cache: "no-store",
    });

    if (!lookupRes.ok) {
      return NextResponse.json({
        status: "unsynced",
        error: `API lấy sản phẩm trả về HTTP ${lookupRes.status}`,
      });
    }

    const lookupData = await lookupRes.json();
    const list: ProductDetail[] = lookupData?.list ?? [];
    if (list.length === 0) {
      return NextResponse.json({
        status: "unsynced",
        error: `Không tìm thấy sản phẩm với barcode ${barcode}`,
      });
    }

    const p = list[0];

    const discountRate = Number(p.discountRate ?? 0);
    let roundedPrice: number;
    if (isRollback) {
      roundedPrice = Math.round(newPrice);
    } else {
      try {
        roundedPrice = calculateTargetPrice(newPrice, discountRate);
      } catch (e) {
        return NextResponse.json({
          status: "unsynced",
          productNo: p.productNo,
          oldPrice: p.price,
          nameVn: p.nameVn,
          nameKr: p.nameKr,
          error: e instanceof Error ? e.message : "discountRate không hợp lệ",
        });
      }
    }

    // Bước 2: Tạo form-data và gọi /store/product/save để cập nhật giá mới
    const formData = new FormData();
    formData.append("productNo", String(p.productNo ?? ""));
    formData.append("productCategoryNo", String(p.productCategoryNo ?? ""));
    formData.append("storeNo", String(p.storeNo ?? ""));
    formData.append("originNo", String(p.originNo ?? ""));
    formData.append("nameKr", p.nameKr ?? "");
    formData.append("nameVn", p.nameVn ?? "");
    formData.append("nameEn", p.nameEn ?? "");
    formData.append("discountRate", String(p.discountRate ?? 0));
    formData.append("isOrderable", String(Boolean(p.isOrderable)));
    formData.append("isShow", String(Boolean(p.isShow)));
    formData.append("isManageStock", String(Boolean(p.isManageStock)));
    formData.append("isR18", String(Boolean(p.isR18)));
    formData.append("isRepresentative", String(Boolean(p.isRepresentative)));

    if (p.file) {
      formData.append("file.fileNo", String(p.file.fileNo ?? ""));
      formData.append("file.targetNo", String(p.file.targetNo ?? ""));
      formData.append("file.targetType", p.file.targetType ?? "");
      formData.append("file.fileName", p.file.fileName ?? "");
      formData.append("file.storedFileName", p.file.storedFileName ?? "");
      formData.append("file.fileSize", String(p.file.fileSize ?? ""));
      formData.append("file.contentType", p.file.contentType ?? "");
      formData.append("file.locale", p.file.locale ?? "");
    }

    if (p.management) {
      formData.append("management.source", p.management.source ?? "");
      formData.append(
        "management.soldByWeight",
        String(Boolean(p.management.soldByWeight))
      );
      formData.append(
        "management.reviewRequired",
        String(Boolean(p.management.reviewRequired))
      );
    }

    formData.append("regDate", p.regDate ?? "");

    // Các trường đặc biệt
    formData.append("isActive", "true");
    formData.append("replaceAdditionalProductCategories", "false");
    formData.append("price", String(roundedPrice));

    const saveRes = await fetch(SAVE_API_URL, {
      method: "POST",
      headers: { "User-Agent": "Mozilla/5.0" },
      body: formData,
    });

    if (!saveRes.ok) {
      const errText = (await saveRes.text()).trim();
      const snippet =
        errText.length > 160 ? errText.slice(0, 160) + "..." : errText;
      return NextResponse.json({
        status: "unsynced",
        productNo: p.productNo,
        oldPrice: p.price,
        nameVn: p.nameVn,
        nameKr: p.nameKr,
        error: snippet
          ? `HTTP ${saveRes.status}: ${snippet}`
          : `API save trả về HTTP ${saveRes.status}`,
      });
    }

    const now = new Date();
    const updatedAt = now.toTimeString().slice(0, 8);

    return NextResponse.json({
      status: "synced",
      productNo: p.productNo,
      oldPrice: p.price,
      discountRate,
      appliedPrice: roundedPrice,
      nameVn: p.nameVn,
      nameKr: p.nameKr,
      nameEn: p.nameEn,
      updatedAt,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Lỗi không xác định khi đồng bộ";
    return NextResponse.json(
      { status: "unsynced", error: message },
      { status: 500 }
    );
  }
}
