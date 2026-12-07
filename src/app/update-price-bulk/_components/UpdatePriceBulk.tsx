"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Hourglass,
  Loader2,
  Lock,
  LogOut,
  Pause,
  Play,
  RotateCw,
  Search,
  Tags,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type SyncStatus = "unsynced" | "syncing" | "synced";
type FilterType = "all" | "unsynced" | "synced" | "failed";

interface PriceBulkItem {
  index: number;
  barcode: string;
  newPrice: number;
  oldPrice?: number;
  discountRate?: number;
  appliedPrice?: number;
  productNo?: number;
  nameVn?: string;
  nameKr?: string;
  nameEn?: string;
  status: SyncStatus;
  error?: string;
  updatedAt?: string;
}

const BATCH_SIZE = 10;
const ITEM_DELAY_MS = 600;
const BATCH_COOLDOWN_SEC = 5;

function parseBarcodeValue(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") {
    return Math.round(val).toLocaleString("fullwide", { useGrouping: false });
  }
  return String(val).trim();
}

function parsePriceValue(val: unknown): number {
  if (typeof val === "number") return Math.round(val);
  if (val === null || val === undefined) return 0;
  const cleaned = String(val).replace(/\D/g, "");
  if (!cleaned) return 0;
  const num = parseInt(cleaned, 10);
  return Number.isFinite(num) ? num : 0;
}

function formatCurrency(num?: number): string {
  if (num === undefined || num === null) return "-";
  return Number(num).toLocaleString("vi-VN") + "đ";
}

export default function UpdatePriceBulk() {
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loginEmail, setLoginEmail] = useState<string>("");
  const [loginPassword, setLoginPassword] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");
  const [loginLoading, setLoginLoading] = useState<boolean>(false);

  useEffect(() => {
    if (sessionStorage.getItem("price_bulk_auth") === "1") {
      setIsAuthenticated(true);
    }
    setAuthChecked(true);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch("/api/common/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          type: "price-bulk",
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        sessionStorage.setItem("price_bulk_auth", "1");
        setIsAuthenticated(true);
      } else {
        setLoginError(data.error || "Email hoặc mật khẩu không đúng.");
      }
    } catch {
      setLoginError("Không thể kết nối đến server.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("price_bulk_auth");
    setIsAuthenticated(false);
    setLoginPassword("");
  };

  const [items, setItems] = useState<PriceBulkItem[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState<string>("");
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [currentBatch, setCurrentBatch] = useState<number>(0);
  const [totalBatches, setTotalBatches] = useState<number>(0);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);

  const [notice, setNotice] = useState<{
    text: string;
    type: "info" | "success" | "error";
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<boolean>(false);

  const showNotice = (
    text: string,
    type: "info" | "success" | "error" = "info"
  ) => {
    setNotice({ text, type });
    setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const stats = useMemo(() => {
    const total = items.length;
    let synced = 0;
    let unsynced = 0;
    let failed = 0;
    for (const it of items) {
      if (it.status === "synced") {
        synced++;
      } else {
        unsynced++;
        if (it.error) failed++;
      }
    }
    return { total, synced, unsynced, failed };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === "synced" && it.status !== "synced") return false;
      if (filter === "unsynced" && it.status === "synced") return false;
      if (filter === "failed" && !it.error) return false;
      if (q) {
        const hay = `${it.barcode} ${it.nameVn ?? ""} ${it.nameKr ?? ""} ${
          it.productNo ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, search]);

  const handleFile = async (file: File) => {
    if (isSyncing) {
      showNotice("Vui lòng tạm dừng trước khi tải file mới.", "error");
      return;
    }
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        firstSheet,
        { defval: "", raw: true }
      );

      if (!rows || rows.length === 0) {
        showNotice("File Excel trống hoặc không có dữ liệu.", "error");
        return;
      }

      const sampleKeys = Object.keys(rows[0]);
      const skuKey = sampleKeys.find(
        (k) => k.trim().toUpperCase() === "SKU"
      );
      const barcodeKey = sampleKeys.find(
        (k) => k.trim().toUpperCase() === "BARCODE"
      );
      const priceKey = sampleKeys.find(
        (k) => k.trim().toUpperCase() === "PRICE"
      );

      if ((!skuKey && !barcodeKey) || !priceKey) {
        showNotice(
          "Không tìm thấy cột SKU/BARCODE hoặc PRICE trong file Excel.",
          "error"
        );
        return;
      }

      const parsed: PriceBulkItem[] = [];
      let idx = 1;
      for (const row of rows) {
        const skuVal = skuKey ? parseBarcodeValue(row[skuKey]) : "";
        const barcodeVal = barcodeKey ? parseBarcodeValue(row[barcodeKey]) : "";
        const barcode = skuVal || barcodeVal;
        if (!barcode) continue;
        const newPrice = parsePriceValue(row[priceKey]);
        parsed.push({
          index: idx++,
          barcode,
          newPrice,
          status: "unsynced",
        });
      }

      if (parsed.length === 0) {
        showNotice("Không có dòng barcode hợp lệ nào trong file.", "error");
        return;
      }

      setItems(parsed);
      showNotice(
        `Đã nạp thành công ${parsed.length} sản phẩm từ ${file.name}.`,
        "success"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Lỗi đọc file";
      showNotice("Lỗi đọc file Excel: " + msg, "error");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const updateItem = (index: number, patch: Partial<PriceBulkItem>) => {
    setItems((prev) =>
      prev.map((it) => (it.index === index ? { ...it, ...patch } : it))
    );
  };

  const syncOneItem = async (item: PriceBulkItem): Promise<string | undefined> => {
    updateItem(item.index, { status: "syncing", error: undefined });
    try {
      const res = await fetch("/api/price-bulk/sync-one", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barcode: item.barcode,
          newPrice: item.newPrice,
        }),
      });
      const data = await res.json();
      updateItem(item.index, {
        status: data.status === "synced" ? "synced" : "unsynced",
        productNo: data.productNo ?? item.productNo,
        oldPrice: data.oldPrice ?? item.oldPrice,
        discountRate: data.discountRate ?? item.discountRate,
        appliedPrice: data.appliedPrice ?? item.appliedPrice,
        nameVn: data.nameVn ?? item.nameVn,
        nameKr: data.nameKr ?? item.nameKr,
        nameEn: data.nameEn ?? item.nameEn,
        error: data.error,
        updatedAt: data.updatedAt,
      });
      return data.error;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Lỗi kết nối server";
      updateItem(item.index, { status: "unsynced", error: msg });
      return msg;
    }
  };

  const sleep = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  const exportFailedOrUnsynced = () => {
    const targetItems = items.filter((it) => it.status !== "synced");
    if (targetItems.length === 0) {
      showNotice("Không có sản phẩm lỗi hoặc chưa đồng bộ để xuất.", "info");
      return;
    }

    const rows = targetItems.map((it) => ({
      BARCODE: it.barcode,
      PRICE: it.newPrice,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ChuaDongBo");
    XLSX.writeFile(wb, "san-pham-chua-dong-bo.xlsx");
    showNotice(
      `Đã xuất ${targetItems.length} sản phẩm lỗi / chưa đồng bộ ra file Excel.`,
      "success"
    );
  };

  const sleepWithCooldown = async (seconds: number): Promise<boolean> => {
    for (let s = seconds; s > 0; s--) {
      if (cancelRef.current) {
        setRestSecondsLeft(0);
        return false;
      }
      setRestSecondsLeft(s);
      await sleep(1000);
    }
    setRestSecondsLeft(0);
    return !cancelRef.current;
  };

  const startSync = async () => {
    if (isSyncing) return;
    const targets = items.filter((it) => it.status !== "synced");
    if (targets.length === 0) {
      showNotice("Tất cả sản phẩm đã được đồng bộ.", "info");
      return;
    }

    cancelRef.current = false;
    setIsSyncing(true);
    const batches = Math.ceil(targets.length / BATCH_SIZE);
    setTotalBatches(batches);
    setCurrentBatch(1);

    for (let i = 0; i < targets.length; i++) {
      if (cancelRef.current) break;

      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      setCurrentBatch(batchNum);

      const errMsg = await syncOneItem(targets[i]);

      if (cancelRef.current) break;

      if (errMsg && errMsg.includes("429")) {
        const ok = await sleepWithCooldown(15);
        if (!ok) break;
      }

      const isEndOfBatch = (i + 1) % BATCH_SIZE === 0;
      const hasMore = i + 1 < targets.length;

      if (isEndOfBatch && hasMore) {
        const ok = await sleepWithCooldown(BATCH_COOLDOWN_SEC);
        if (!ok) break;
      } else if (hasMore) {
        await sleep(ITEM_DELAY_MS);
      }
    }

    setIsSyncing(false);
    setRestSecondsLeft(0);
    if (cancelRef.current) {
      showNotice("Đã tạm dừng đồng bộ.", "info");
    } else {
      showNotice("Đã hoàn tất đợt đồng bộ!", "success");
    }
  };

  const pauseSync = () => {
    cancelRef.current = true;
  };

  const resetList = () => {
    if (isSyncing) {
      showNotice("Vui lòng tạm dừng trước khi xóa danh sách.", "error");
      return;
    }
    setItems([]);
    setFileName("");
  };

  const copyBarcode = (code: string) => {
    navigator.clipboard.writeText(code);
    showNotice(`Đã copy barcode: ${code}`, "info");
  };

  if (!authChecked) {
    return <div className="min-h-screen bg-[#F8FAFC]" />;
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4 text-slate-800">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05)] space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#47BEF6] text-white rounded shadow-[0_1px_2px_rgba(71,190,246,0.3)]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold tracking-tight text-slate-900 leading-tight">
                Đăng nhập
              </h1>
              <p className="text-[11px] text-slate-400 font-medium tracking-wide">
                Cập Nhật Giá Hàng Loạt
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-[#47BEF6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mật khẩu
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-[#47BEF6]"
              />
            </div>

            {loginError && (
              <p className="text-xs text-rose-600 font-medium">{loginError}</p>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full px-3.5 py-2 border border-[#47BEF6] bg-white hover:bg-sky-50 text-[#0284c7] rounded text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {loginLoading ? "Đang kiểm tra..." : "Đăng nhập"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-800">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="w-full px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#47BEF6] text-white rounded shadow-[0_1px_2px_rgba(71,190,246,0.3)]">
              <Tags className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold tracking-tight text-slate-900 leading-tight">
                Cập Nhật Giá Hàng Loạt
              </h1>
              <p className="text-[11px] text-slate-400 font-medium tracking-wide">
                Đồng bộ giá sản phẩm từ file Excel lên Youth Market
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
              <span className="text-slate-500">Tổng:</span>
              <span className="font-bold text-slate-900 ml-1">
                {stats.total}
              </span>
            </div>
            <div className="bg-sky-50 px-2.5 py-1.5 rounded border border-sky-200">
              <span className="text-[#32aee8]">Đồng bộ:</span>
              <span className="font-bold text-sky-900 ml-1">
                {stats.synced}
              </span>
            </div>
            <div className="bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
              <span className="text-amber-700">Chưa đồng bộ:</span>
              <span className="font-bold text-amber-800 ml-1">
                {stats.unsynced}
              </span>
            </div>
            {stats.failed > 0 && (
              <div className="bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200">
                <span className="text-rose-700">Lỗi:</span>
                <span className="font-bold text-rose-800 ml-1">
                  {stats.failed}
                </span>
              </div>
            )}
            <button
              onClick={handleLogout}
              title="Đăng xuất"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </header>

      {/* Notice Banner */}
      {notice && (
        <div className="max-w-[96%] mx-auto px-4 w-full mt-3">
          <div
            className={`px-4 py-2 rounded-lg text-xs flex items-center justify-between border ${
              notice.type === "error"
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : notice.type === "success"
                ? "bg-sky-50 border-sky-200 text-sky-800"
                : "bg-sky-50 border-sky-200 text-sky-800"
            }`}
          >
            <span className="font-medium">{notice.text}</span>
            <button
              onClick={() => setNotice(null)}
              className="hover:opacity-75"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 w-full px-4 md:px-6 py-5 space-y-4">
        {/* Upload & Controls */}
        <section className="bg-white rounded border border-slate-200 p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* File Upload */}
            <div className="lg:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                1. Tải lên file Excel (.xlsx, .xls, .csv) gồm cột{" "}
                <code className="bg-sky-50 px-1 py-0.5 rounded text-[#32aee8] font-mono">
                  SKU
                </code>{" "}
                (ưu tiên),{" "}
                <code className="bg-sky-50 px-1 py-0.5 rounded text-[#32aee8] font-mono">
                  BARCODE
                </code>{" "}
                và{" "}
                <code className="bg-sky-50 px-1 py-0.5 rounded text-[#32aee8] font-mono">
                  PRICE
                </code>
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files.length > 0) {
                    handleFile(e.dataTransfer.files[0]);
                  }
                }}
                className={`border-2 border-dashed rounded p-10 text-center cursor-pointer transition ${
                  isDragging
                    ? "border-[#47BEF6] bg-sky-50/50"
                    : "border-slate-300 hover:border-[#47BEF6] bg-slate-50/70 hover:bg-sky-50/30"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleFile(e.target.files[0]);
                    }
                  }}
                />
                <FileSpreadsheet className="w-6 h-6 text-[#47BEF6] mx-auto mb-1.5" />
                <p className="text-xs font-medium text-slate-700">
                  Kéo thả file vào đây hoặc{" "}
                  <span className="text-[#32aee8] underline">chọn file</span>
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {fileName || "Chưa chọn file nào"}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="lg:col-span-4 flex flex-col gap-2">
              <div className="text-xs font-semibold text-slate-700">
                2. Điều khiển đồng bộ
              </div>
              <button
                onClick={startSync}
                disabled={isSyncing || stats.unsynced === 0}
                className="w-full px-3.5 py-2 border border-[#47BEF6] bg-white hover:bg-sky-50 text-[#0284c7] rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Bắt đầu đồng bộ</span>
              </button>
              <button
                onClick={pauseSync}
                disabled={!isSyncing}
                className="w-full px-3.5 py-2 border border-amber-400 bg-white hover:bg-amber-50 text-amber-700 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Tạm dừng</span>
              </button>
              <button
                onClick={resetList}
                disabled={isSyncing}
                className="w-full px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa danh sách</span>
              </button>
              <button
                onClick={exportFailedOrUnsynced}
                disabled={isSyncing || stats.unsynced === 0}
                className="w-full px-3.5 py-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-300 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất Excel lỗi / chưa đồng bộ ({stats.unsynced})</span>
              </button>
            </div>
          </div>

          {/* Live Progress Bar */}
          {isSyncing && (
            <div className="bg-sky-50 border border-sky-200 rounded px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-sky-900">
                <Loader2 className="w-4 h-4 animate-spin text-[#47BEF6]" />
                <span>
                  Đang đồng bộ Batch {currentBatch} / {totalBatches} (
                  {stats.synced}/{stats.total} hoàn tất)
                </span>
              </div>
              {restSecondsLeft > 0 && (
                <div className="px-2.5 py-1 bg-amber-100 text-amber-800 border border-amber-300 rounded font-semibold flex items-center gap-1.5">
                  <Hourglass className="w-3.5 h-3.5" />
                  <span>
                    Đang tạm nghỉ {restSecondsLeft}s để tránh rate limit...
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Filter & Search */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs">
            {(
              [
                { id: "all", label: "Tất cả" },
                { id: "unsynced", label: "Chưa đồng bộ" },
                { id: "synced", label: "Đồng bộ" },
                { id: "failed", label: "Có lỗi" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded border transition-all ${
                  filter === tab.id
                    ? "font-semibold bg-sky-50 text-[#0284c7] border-[#47BEF6]"
                    : "font-medium bg-white border-slate-200 text-slate-700 hover:border-[#47BEF6]/70 hover:bg-sky-50/30"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm barcode hoặc tên sản phẩm..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-[#47BEF6]"
            />
          </div>
        </section>

        {/* Table */}
        <section className="bg-white rounded border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3 w-12 text-center">#</th>
                  <th className="py-2.5 px-3">Barcode</th>
                  <th className="py-2.5 px-3">ProductNo</th>
                  <th className="py-2.5 px-3">Tên sản phẩm</th>
                  <th className="py-2.5 px-3 text-right">Giá cũ</th>
                  <th className="py-2.5 px-3 text-right">Giá mong muốn (Excel)</th>
                  <th className="py-2.5 px-3 text-right">% Giảm giá</th>
                  <th className="py-2.5 px-3 text-right">Giá đồng bộ thực sự</th>
                  <th className="py-2.5 px-3 text-center">Trạng thái</th>
                  <th className="py-2.5 px-3">Ghi chú / Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => (
                  <tr
                    key={item.index}
                    className="hover:bg-slate-50/80 transition"
                  >
                    <td className="py-2.5 px-3 text-center text-slate-500 font-medium">
                      {item.index}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      <span
                        onClick={() => copyBarcode(item.barcode)}
                        title="Click để copy"
                        className="cursor-pointer hover:text-[#32aee8]"
                      >
                        {item.barcode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {item.productNo ? (
                        <span className="font-mono text-slate-700">
                          {item.productNo}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td
                      className="py-2.5 px-3 max-w-xs"
                      title={
                        [item.nameVn, item.nameKr, item.nameEn]
                          .filter(Boolean)
                          .join(" | ") || ""
                      }
                    >
                      {item.nameVn || item.nameKr || item.nameEn ? (
                        <div className="space-y-0.5">
                          {item.nameVn && (
                            <div className="font-medium text-slate-900 truncate">
                              {item.nameVn}
                            </div>
                          )}
                          {item.nameKr && (
                            <div className="text-[11px] text-slate-800 truncate">
                              {item.nameKr}
                            </div>
                          )}
                          {item.nameEn && (
                            <div className="text-[11px] text-slate-700 truncate">
                              {item.nameEn}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">
                          Chưa lấy thông tin
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-900">
                      {item.oldPrice ? (
                        formatCurrency(item.oldPrice)
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {formatCurrency(item.newPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-700">
                      {item.discountRate !== undefined ? (
                        item.discountRate
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {item.appliedPrice !== undefined ? (
                        formatCurrency(item.appliedPrice)
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {item.status === "synced" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#47BEF6]/15 text-[#0284c7]">
                          <CheckCircle2 className="w-3 h-3" />
                          đồng bộ
                        </span>
                      ) : item.status === "syncing" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          đang đồng bộ
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                          <Clock className="w-3 h-3" />
                          chưa đồng bộ
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {item.error ? (
                        <div className="text-rose-600 text-[11px] mb-1 max-w-xs break-words">
                          {item.error}
                        </div>
                      ) : item.updatedAt && item.status === "synced" ? (
                          <>
                            <span className="text-slate-600  text-[11px] mb-2 max-w-xs break-words">
                              Lúc {item.updatedAt}
                              </span>
                              <br/>
                        </>
                      ) : null}
                      {item.status !== "syncing" && (
                        <button
                          onClick={() => syncOneItem(item)}
                          disabled={isSyncing}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-white hover:bg-sky-50 hover:text-[#32aee8] hover:border-[#47BEF6]/60 border border-slate-200 rounded transition-colors disabled:opacity-40"
                        >
                          <RotateCw className="w-3 h-3" />
                          {item.status === "synced" ? "Chạy lại" : "Đồng bộ"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredItems.length === 0 && (
            <div className="py-14 text-center text-slate-400">
              <Upload className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">
                Chưa có dữ liệu sản phẩm.
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Hãy tải lên file Excel (.xlsx) chứa cột SKU (ưu tiên) / BARCODE và PRICE.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
