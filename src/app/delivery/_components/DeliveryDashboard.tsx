"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  MapPin,
  Clock,
  Package,
  Truck,
  RotateCcw,
  X,
} from "lucide-react";
import { formatTabDate, getDateRange, getTodayVN } from "@/lib/dateUtils";

interface Restaurant {
  _id: string;
  name: string;
  deliveryTime: string;
  address: string;
}

interface Shipper {
  _id: string;
  name: string;
}

interface OrderItem {
  _id?: string;
  name: string;
  quantity: number;
  unit: string;
  salaQty: number;
  diamondQty: number;
  isCarryover?: boolean;
  carriedFromDate?: string;
}

interface DailyOrder {
  _id: string;
  date: string;
  restaurantId?: string;
  restaurantName: string;
  deliveryTime: string;
  address: string;
  shipper: string;
  status: "pending" | "delivering" | "delivered";
  items: OrderItem[];
}

const COMMON_UNITS = ["thùng", "kg", "gói", "hộp", "chai", "can", "lít", "cái"];

const STATUS_LABELS: Record<DailyOrder["status"], string> = {
  pending: "Chưa giao",
  delivering: "Đang giao",
  delivered: "Đã giao",
};

const STATUS_STYLES: Record<DailyOrder["status"], string> = {
  pending: "bg-white text-rose-600 border-slate-200",
  delivering: "bg-white text-amber-600 border-slate-200",
  delivered: "bg-white text-emerald-600 border-slate-200",
};

export default function DeliveryDashboard() {
  const [today, setToday] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [dates, setDates] = useState<string[]>([]);

  useEffect(() => {
    const t = getTodayVN();
    setToday(t);
    setSelectedDate(t);
    setDates(getDateRange(t, 7, 7));
  }, []);

  const [badges, setBadges] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<DailyOrder[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [shippers, setShippers] = useState<Shipper[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Track dirty/saving state per order
  const [dirtyOrders, setDirtyOrders] = useState<Record<string, boolean>>({});
  const [savingOrders, setSavingOrders] = useState<Record<string, boolean>>({});

  // Inline Add Order Panel (below latest record)
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newRestaurantName, setNewRestaurantName] = useState<string>("");
  const [showRestDropdown, setShowRestDropdown] = useState<boolean>(false);
  const [newOrderItems, setNewOrderItems] = useState<
    { name: string; quantity: number; unit: string }[]
  >([{ name: "", quantity: 1, unit: "thùng" }]);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Inline add item state per order
  const [inlineItemName, setInlineItemName] = useState<Record<string, string>>({});
  const [inlineItemQty, setInlineItemQty] = useState<Record<string, string>>({});
  const [inlineItemUnit, setInlineItemUnit] = useState<Record<string, string>>({});

  const tabsRef = useRef<HTMLDivElement>(null);
  const addFormRef = useRef<HTMLDivElement>(null);

  const fetchBadges = useCallback(async () => {
    if (dates.length === 0) return;
    try {
      const res = await fetch(`/api/delivery/orders/badges?dates=${dates.join(",")}`);
      if (res.ok) {
        const data = await res.json();
        setBadges(data);
      }
    } catch (err) {
      console.error("Failed to fetch badges:", err);
    }
  }, [dates]);

  const fetchOrders = useCallback(async (date: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/delivery/orders?date=${date}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("/api/delivery/restaurants").then((r) => r.json()),
      fetch("/api/delivery/shippers").then((r) => r.json()),
    ])
      .then(([restData, shipData]) => {
        if (Array.isArray(restData)) setRestaurants(restData);
        if (Array.isArray(shipData)) setShippers(shipData);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    fetchOrders(selectedDate);
    fetchBadges();
  }, [selectedDate, fetchOrders, fetchBadges]);

  const scrollTabs = (dir: "left" | "right") => {
    if (!tabsRef.current) return;
    tabsRef.current.scrollBy({
      left: dir === "left" ? -240 : 240,
      behavior: "smooth",
    });
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "smooth",
      });
    }, 50);
  };

  const handleOpenAddForm = () => {
    setShowAddForm(true);
    scrollToBottom();
  };

  const handleSaveOrder = async (order: DailyOrder) => {
    setSavingOrders((prev) => ({ ...prev, [order._id]: true }));
    try {
      const res = await fetch(`/api/delivery/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shipper: order.shipper,
          status: order.status,
          items: order.items,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setOrders((prev) =>
          prev.map((o) => (o._id === order._id ? updated : o))
        );
        setDirtyOrders((prev) => ({ ...prev, [order._id]: false }));
        fetchBadges();
      }
    } catch (err) {
      console.error("Save order failed:", err);
    } finally {
      setSavingOrders((prev) => ({ ...prev, [order._id]: false }));
    }
  };

  const handleUpdateOrderLocal = (
    orderId: string,
    patch: Partial<DailyOrder>
  ) => {
    setOrders((prev) =>
      prev.map((o) => (o._id === orderId ? { ...o, ...patch } : o))
    );
    setDirtyOrders((prev) => ({ ...prev, [orderId]: true }));
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm("Xóa đơn hàng này?")) return;
    setOrders((prev) => prev.filter((o) => o._id !== orderId));
    await fetch(`/api/delivery/orders/${orderId}`, { method: "DELETE" });
    fetchBadges();
  };

  const handleItemFieldChange = (
    order: DailyOrder,
    itemIndex: number,
    field: keyof OrderItem,
    value: string | number
  ) => {
    const updatedItems = order.items.map((item, idx) =>
      idx === itemIndex ? { ...item, [field]: value } : item
    );
    handleUpdateOrderLocal(order._id, { items: updatedItems });
  };

  const handleRemoveItem = (order: DailyOrder, itemIndex: number) => {
    const updatedItems = order.items.filter((_, idx) => idx !== itemIndex);
    handleUpdateOrderLocal(order._id, { items: updatedItems });
  };

  const handleAddInlineItem = (order: DailyOrder) => {
    const name = (inlineItemName[order._id] || "").trim();
    const qty = Number(inlineItemQty[order._id] || 1) || 1;
    const unit = inlineItemUnit[order._id] || "thùng";
    if (!name) return;

    const updatedItems: OrderItem[] = [
      ...order.items,
      { name, quantity: qty, unit, salaQty: 0, diamondQty: 0 },
    ];
    handleUpdateOrderLocal(order._id, { items: updatedItems });
    setInlineItemName((prev) => ({ ...prev, [order._id]: "" }));
    setInlineItemQty((prev) => ({ ...prev, [order._id]: "" }));
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRestaurantName.trim()) return;
    setSubmitting(true);

    const matchedRest = restaurants.find(
      (r) => r.name.toLowerCase() === newRestaurantName.trim().toLowerCase()
    );

    const parsedItems: OrderItem[] = newOrderItems
      .filter((item) => item.name.trim() !== "")
      .map((item) => ({
        name: item.name.trim(),
        quantity: Number(item.quantity) || 1,
        unit: item.unit || "thùng",
        salaQty: 0,
        diamondQty: 0,
      }));

    try {
      const res = await fetch("/api/delivery/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          restaurantId: matchedRest?._id,
          restaurantName: matchedRest ? matchedRest.name : newRestaurantName.trim(),
          deliveryTime: matchedRest?.deliveryTime || "",
          address: matchedRest?.address || "",
          shipper: "",
          status: "pending",
          items: parsedItems,
        }),
      });

      if (res.ok) {
        const created = await res.json();
        setOrders((prev) => [...prev, created]);
        setShowAddForm(false);
        setNewRestaurantName("");
        setNewOrderItems([{ name: "", quantity: 1, unit: "thùng" }]);
        fetchBadges();
        scrollToBottom();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const filteredOrders = orders;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="w-full px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#47BEF6] text-white rounded shadow-[0_1px_2px_rgba(71,190,246,0.3)]">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold tracking-tight text-slate-900 leading-tight">
                Quản Lý Giao Hàng
              </h1>
              <p className="text-[11px] text-slate-400 font-medium tracking-wide">
                Hệ thống điều phối đơn hàng nhà hàng
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleOpenAddForm}
              className="inline-flex items-center gap-1.5 bg-[#47BEF6] hover:bg-[#32aee8] text-white text-xs font-semibold px-3.5 py-1.5 rounded shadow-[0_1px_2px_rgba(71,190,246,0.25)] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm đơn
            </button>
          </div>
        </div>

        {/* Horizontal Date Tabs */}
        <div className="w-full px-2 md:px-4 pb-2.5 flex items-center gap-1">
          <button
            onClick={() => scrollTabs("left")}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors shrink-0"
            aria-label="Lướt trái"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            ref={tabsRef}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 px-1 flex-1"
          >
            {dates.map((d) => {
              const { dayLabel, dateLabel } = formatTabDate(d);
              const isSelected = d === selectedDate;
              const isToday = d === today;
              const unfinished = badges[d] || 0;

              return (
                <button
                  key={d}
                  onClick={() => setSelectedDate(d)}
                  className={`relative shrink-0 flex flex-col items-center px-3.5 py-1.5 rounded border text-xs transition-all ${
                    isSelected
                      ? "bg-[#47BEF6] text-white border-[#47BEF6] shadow-[0_1px_3px_rgba(71,190,246,0.3)]"
                      : "bg-white text-slate-700 border-slate-200 hover:border-[#47BEF6]/70 hover:bg-sky-50/30"
                  }`}
                >
                  <span className="font-semibold tracking-tight">
                    {isToday ? "Hôm nay" : dayLabel}
                  </span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isSelected ? "text-sky-50" : "text-slate-400"
                    }`}
                  >
                    {dateLabel}
                  </span>

                  {unfinished > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums shadow-sm">
                      {unfinished}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => scrollTabs("right")}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors shrink-0"
            aria-label="Lướt phải"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content - Full Width */}
      <main className="w-full px-4 md:px-6 py-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Danh sách đơn hàng ({filteredOrders.length})
          </span>
        </div>
        {loading ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            Đang tải đơn hàng ngày {selectedDate}...
          </div>
        ) : filteredOrders.length === 0 && !showAddForm ? (
          <div className="bg-white border border-dashed border-slate-300 rounded p-12 text-center">
            <Package className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm font-medium">
              Chưa có đơn hàng nào cho ngày {selectedDate}
            </p>
            <button
              onClick={handleOpenAddForm}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#32aee8] hover:underline"
            >
              <Plus className="w-4 h-4" /> Tạo đơn hàng mới
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => (
              <div
                key={order._id}
                className="w-full bg-white rounded border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.03)] overflow-hidden"
              >
                {/* Card Header */}
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-semibold text-[15px] tracking-tight text-slate-900">
                      {order.restaurantName}
                    </h2>
                    {order.deliveryTime && (
                      <span className="text-xs text-slate-600 flex items-center gap-1 bg-white border border-slate-200/80 px-2 py-0.5 rounded">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {order.deliveryTime}
                      </span>
                    )}
                    {order.address && (
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {order.address}
                      </span>
                    )}
                  </div>

                  {/* Controls: Shipper, Status, Save, Delete */}
                  <div className="flex items-end gap-2.5 flex-wrap">
                    {/* Shipper */}
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] text-slate-500 font-medium">
                        Shipper phụ trách
                      </span>
                      <select
                        value={order.shipper}
                        onChange={(e) =>
                          handleUpdateOrderLocal(order._id, {
                            shipper: e.target.value,
                          })
                        }
                        className="h-8 w-44 border border-slate-200 rounded-md px-2.5 bg-white text-xs font-medium text-slate-700 outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                      >
                        <option value="">Chọn shipper</option>
                        {shippers.map((s) => (
                          <option key={s._id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Trạng thái */}
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] text-slate-500 font-medium">
                        Trạng thái giao
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleUpdateOrderLocal(order._id, {
                            status: e.target.value as DailyOrder["status"],
                          })
                        }
                        className={`h-8 w-36 border rounded-md px-2.5 text-xs outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors ${
                          STATUS_STYLES[order.status]
                        }`}
                      >
                        {Object.entries(STATUS_LABELS).map(([val, label]) => (
                          <option key={val} value={val} className="text-slate-800 bg-white">
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Lưu */}
                    <button
                      onClick={() => handleSaveOrder(order)}
                      disabled={savingOrders[order._id]}
                      className={`h-8 px-4 rounded-md text-xs font-semibold border transition-colors ${
                        dirtyOrders[order._id]
                          ? "bg-[#47BEF6] text-white border-[#47BEF6] hover:bg-[#32aee8] shadow-[0_1px_2px_rgba(71,190,246,0.25)]"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {savingOrders[order._id]
                        ? "Đang lưu..."
                        : dirtyOrders[order._id]
                          ? "Lưu *"
                          : "Lưu"}
                    </button>

                    {/* Xóa */}
                    <button
                      onClick={() => handleDeleteOrder(order._id)}
                      className="h-8 w-8 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                      title="Xóa đơn"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Items Table Header (Desktop) */}
                <div className="hidden md:grid px-4 py-2 bg-slate-50/40 border-b border-slate-100 grid-cols-12 gap-2.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <div className="col-span-3">Sản phẩm</div>
                  <div className="col-span-2 text-center">Số lượng</div>
                  <div className="col-span-2">Đơn vị</div>
                  <div className="col-span-2 text-center">SL Sala</div>
                  <div className="col-span-2 text-center">SL Diamond</div>
                  <div className="col-span-1 text-right">Trạng thái</div>
                </div>

                {/* Items List - Single Line Per Row */}
                <div className="divide-y divide-slate-100">
                  {order.items.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      Chưa có sản phẩm nào
                    </p>
                  ) : (
                    order.items.map((item, idx) => {
                      const totalProvided =
                        (Number(item.salaQty) || 0) +
                        (Number(item.diamondQty) || 0);
                      const targetQty = Number(item.quantity) || 0;
                      const isEnough = targetQty > 0 && totalProvided >= targetQty;
                      const isOver = totalProvided > targetQty;

                      return (
                        <div
                          key={item._id || idx}
                          className="px-4 py-2.5 md:py-2 grid grid-cols-2 md:grid-cols-12 gap-2 md:gap-2.5 items-center hover:bg-slate-50/50 transition-colors"
                        >
                          {/* Name */}
                          <div className="col-span-2 md:col-span-3 flex items-center gap-1.5 min-w-0">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                handleItemFieldChange(
                                  order,
                                  idx,
                                  "name",
                                  e.target.value
                                )
                              }
                              className="w-full text-[13px] text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                            />
                            {item.isCarryover && (
                              <span
                                title={`Bù từ ngày ${item.carriedFromDate}`}
                                className="shrink-0 inline-flex items-center gap-0.5 text-[10px] bg-amber-50 text-amber-700 border border-amber-200/80 px-1.5 py-0.5 rounded font-medium"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                Bù
                              </span>
                            )}
                          </div>

                          {/* Quantity */}
                          <div className="col-span-1 md:col-span-2">
                            <span className="md:hidden block text-[10px] font-medium text-slate-400 mb-0.5">
                              Số lượng
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={item.quantity}
                              onChange={(e) =>
                                handleItemFieldChange(
                                  order,
                                  idx,
                                  "quantity",
                                  Number(e.target.value)
                                )
                              }
                              className="w-full text-[13px] font-medium tabular-nums text-center text-slate-800 border border-slate-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                            />
                          </div>

                          {/* Unit */}
                          <div className="col-span-1 md:col-span-2">
                            <span className="md:hidden block text-[10px] font-medium text-slate-400 mb-0.5">
                              Đơn vị
                            </span>
                            <select
                              value={item.unit || "thùng"}
                              onChange={(e) =>
                                handleItemFieldChange(
                                  order,
                                  idx,
                                  "unit",
                                  e.target.value
                                )
                              }
                              className="w-full text-[13px] text-slate-700 border border-slate-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                            >
                              {COMMON_UNITS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Sala Qty */}
                          <div className="col-span-1 md:col-span-2">
                            <span className="md:hidden block text-[10px] font-medium text-slate-400 mb-0.5">
                              SL Sala
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={item.salaQty ?? 0}
                              onChange={(e) =>
                                handleItemFieldChange(
                                  order,
                                  idx,
                                  "salaQty",
                                  Number(e.target.value)
                                )
                              }
                              className={`w-full text-[13px] font-medium tabular-nums text-center border rounded px-2 py-1.5 outline-none transition-colors ${
                                isOver
                                  ? "border-rose-400 bg-rose-50/70 text-rose-600 focus:border-rose-500"
                                  : "border-slate-200 bg-white text-slate-800 focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15"
                              }`}
                            />
                          </div>

                          {/* Diamond Qty */}
                          <div className="col-span-1 md:col-span-2">
                            <span className="md:hidden block text-[10px] font-medium text-slate-400 mb-0.5">
                              SL Diamond
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={item.diamondQty ?? 0}
                              onChange={(e) =>
                                handleItemFieldChange(
                                  order,
                                  idx,
                                  "diamondQty",
                                  Number(e.target.value)
                                )
                              }
                              className={`w-full text-[13px] font-medium tabular-nums text-center border rounded px-2 py-1.5 outline-none transition-colors ${
                                isOver
                                  ? "border-rose-400 bg-rose-50/70 text-rose-600 focus:border-rose-500"
                                  : "border-slate-200 bg-white text-slate-800 focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15"
                              }`}
                            />
                          </div>

                          {/* Auto Status + Delete */}
                          <div className="col-span-2 md:col-span-1 flex items-center justify-end gap-1.5 pt-1 md:pt-0">
                            <span
                              className={`text-xs px-1.5 py-0.5 ${
                                isEnough ? "text-emerald-600" : "text-rose-600"
                              }`}
                            >
                              {isEnough ? "Đủ" : "Không đủ"}
                            </span>
                            <button
                              onClick={() => handleRemoveItem(order, idx)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                              title="Xóa món"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Inline Add Item Row */}
                <div className="px-4 py-2.5 bg-slate-50/40 border-t border-slate-100 flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Thêm sản phẩm..."
                    value={inlineItemName[order._id] || ""}
                    onChange={(e) =>
                      setInlineItemName((prev) => ({
                        ...prev,
                        [order._id]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddInlineItem(order);
                    }}
                    className="flex-1 text-xs border border-slate-200 rounded px-2.5 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Số lượng"
                    value={inlineItemQty[order._id] || 1}
                    onChange={(e) =>
                      setInlineItemQty((prev) => ({
                        ...prev,
                        [order._id]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddInlineItem(order);
                    }}
                    className="w-36 text-xs tabular-nums text-center border border-slate-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                  />
                  <select
                    value={inlineItemUnit[order._id] || "thùng"}
                    onChange={(e) =>
                      setInlineItemUnit((prev) => ({
                        ...prev,
                        [order._id]: e.target.value,
                      }))
                    }
                    className="w-36 text-xs border border-slate-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                  >
                    {COMMON_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleAddInlineItem(order)}
                    className="px-3 py-1.5 bg-[#47BEF6] hover:bg-[#32aee8] text-white rounded text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Inline Add Order Form (expands below latest record) */}
        {showAddForm && (
          <div
            ref={addFormRef}
            className="w-full bg-white rounded border-2 border-[#47BEF6] shadow-[0_2px_12px_rgba(71,190,246,0.12)] p-5"
          >
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Thêm đơn hàng mới
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewOrderItems((prev) => [
                      ...prev,
                      { name: "", quantity: 1, unit: "thùng" },
                    ]);
                    scrollToBottom();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 px-2.5 py-1 rounded transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm dòng
                </button>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="text-slate-400 hover:text-slate-600 transition-colors p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-3.5">
              <div className="relative">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nhà hàng
                </label>
                <input
                  type="text"
                  required
                  value={newRestaurantName}
                  onFocus={() => setShowRestDropdown(true)}
                  onBlur={() => setTimeout(() => setShowRestDropdown(false), 150)}
                  onChange={(e) => {
                    setNewRestaurantName(e.target.value);
                    setShowRestDropdown(true);
                  }}
                  placeholder="Tìm hoặc nhập tên nhà hàng..."
                  className="w-full border border-slate-200 rounded px-3 py-2 text-sm bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                />
                {showRestDropdown && (
                  <div className="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded shadow-lg max-h-56 overflow-y-auto z-30">
                    {restaurants
                      .filter((r) =>
                        r.name
                          .toLowerCase()
                          .includes(newRestaurantName.trim().toLowerCase())
                      )
                      .map((r) => (
                        <button
                          key={r._id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setNewRestaurantName(r.name);
                            setShowRestDropdown(false);
                          }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-sky-50/50 border-b border-slate-100 last:border-b-0 transition-colors"
                        >
                          <div className="font-medium text-slate-900">
                            {r.name}
                          </div>
                          {r.address && (
                            <div className="text-[11px] text-slate-400 truncate">
                              {r.address}
                            </div>
                          )}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Danh sách sản phẩm
                </label>

                <div className="space-y-2">
                  {newOrderItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Tên sản phẩm..."
                        value={item.name}
                        onChange={(e) =>
                          setNewOrderItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, name: e.target.value } : it
                            )
                          )
                        }
                        className="flex-1 text-sm border border-slate-200 rounded px-2.5 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Số lượng"
                        value={item.quantity}
                        onChange={(e) =>
                          setNewOrderItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, quantity: Number(e.target.value) }
                                : it
                            )
                          )
                        }
                        className="w-20 text-sm tabular-nums text-center border border-slate-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                      />
                      <select
                        value={item.unit}
                        onChange={(e) =>
                          setNewOrderItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, unit: e.target.value } : it
                            )
                          )
                        }
                        className="text-sm border border-slate-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#47BEF6] focus:ring-2 focus:ring-[#47BEF6]/15 transition-colors"
                      >
                        {COMMON_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      {newOrderItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewOrderItems((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                          title="Xóa dòng"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 rounded transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 text-xs font-semibold bg-[#47BEF6] hover:bg-[#32aee8] text-white rounded disabled:opacity-50 shadow-[0_1px_2px_rgba(71,190,246,0.25)] transition-colors"
                >
                  {submitting ? "Đang lưu..." : "Tạo đơn"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
