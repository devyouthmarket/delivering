import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { DailyOrder } from "@/models/DailyOrder";
import { getPreviousDate, getTodayVN } from "@/lib/dateUtils";

async function carryoverOutOfStockItems(targetDate: string) {
  const today = getTodayVN();
  // Never auto-fill for future dates
  if (targetDate > today) return;

  const prevDate = getPreviousDate(targetDate);

  // Find all orders from previous day
  const prevOrders = await DailyOrder.find({
    date: prevDate,
  });

  for (const prevOrder of prevOrders) {
    const isDelivered =
      prevOrder.status === "delivered" || prevOrder.status === "delivering";

    const itemsToCarry = prevOrder.items.filter(
      (item: {
        quantity: number;
        salaQty: number;
        diamondQty: number;
        carriedOverToNextDay?: boolean;
      }) => {
        if (item.carriedOverToNextDay) return false;
        if (isDelivered) {
          // Delivered order: only carry over items that were short
          return (item.salaQty || 0) + (item.diamondQty || 0) < (item.quantity || 0);
        }
        // Pending order: carry over all items
        return true;
      }
    );

    if (itemsToCarry.length === 0) continue;

    // Check if an order for this restaurant already exists on targetDate
    const existingOrder = await DailyOrder.findOne({
      date: targetDate,
      restaurantName: prevOrder.restaurantName,
    });

    const carryoverItems = itemsToCarry.map(
      (item: {
        name: string;
        quantity: number;
        unit: string;
        salaQty: number;
        diamondQty: number;
      }) => {
        if (isDelivered) {
          const remaining = Math.max(
            0,
            (item.quantity || 0) - ((item.salaQty || 0) + (item.diamondQty || 0))
          );
          return {
            name: item.name,
            quantity: remaining,
            unit: item.unit || "thùng",
            salaQty: 0,
            diamondQty: 0,
            isCarryover: true,
            carriedFromDate: prevDate,
            carriedOverToNextDay: false,
          };
        }
        // Pending order: keep original quantity, salaQty, diamondQty
        return {
          name: item.name,
          quantity: item.quantity || 0,
          unit: item.unit || "thùng",
          salaQty: item.salaQty || 0,
          diamondQty: item.diamondQty || 0,
          isCarryover: true,
          carriedFromDate: prevDate,
          carriedOverToNextDay: false,
        };
      }
    );

    if (existingOrder) {
      existingOrder.items.push(...carryoverItems);
      await existingOrder.save();
    } else {
      await DailyOrder.create({
        date: targetDate,
        restaurantId: prevOrder.restaurantId,
        restaurantName: prevOrder.restaurantName,
        deliveryTime: prevOrder.deliveryTime,
        address: prevOrder.address,
        branch: prevOrder.branch || "Sala",
        shipper: "",
        status: "pending",
        items: carryoverItems,
      });
    }

    // Mark items on previous order as carried over
    for (const item of prevOrder.items) {
      if (isDelivered) {
        if (
          (item.salaQty || 0) + (item.diamondQty || 0) < (item.quantity || 0) &&
          !item.carriedOverToNextDay
        ) {
          item.carriedOverToNextDay = true;
        }
      } else if (!item.carriedOverToNextDay) {
        item.carriedOverToNextDay = true;
      }
    }
    await prevOrder.save();
  }
}

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const date = req.nextUrl.searchParams.get("date");
    if (!date) {
      return NextResponse.json({ error: "Missing date parameter" }, { status: 400 });
    }

    await carryoverOutOfStockItems(date);

    const orders = await DailyOrder.find({ date }).sort({ createdAt: 1 }).lean();
    return NextResponse.json(orders);
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const {
      date,
      restaurantId,
      restaurantName,
      deliveryTime = "",
      address = "",
      branch = "Sala",
      shipper = "",
      status = "pending",
      items = [],
    } = body;

    if (!date || !restaurantName) {
      return NextResponse.json(
        { error: "Ngày và tên nhà hàng là bắt buộc" },
        { status: 400 }
      );
    }

    const order = await DailyOrder.create({
      date,
      restaurantId: restaurantId || undefined,
      restaurantName: String(restaurantName).trim(),
      deliveryTime: String(deliveryTime).trim(),
      address: String(address).trim(),
      branch,
      shipper,
      status,
      items,
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
