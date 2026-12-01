import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";
import { connectDB } from "./mongodb";
import { Restaurant } from "@/models/Restaurant";
import { Shipper } from "@/models/Shipper";

export async function seedDatabase() {
  await connectDB();

  // 1. Seed Shippers
  const defaultShippers = ["NA", "TMH"];
  for (const name of defaultShippers) {
    await Shipper.updateOne(
      { name },
      { $setOnInsert: { name, active: true } },
      { upsert: true }
    );
  }

  // 2. Seed Restaurants from store.xlsx
  const filePath = path.join(process.cwd(), "store.xlsx");
  const buf = fs.readFileSync(filePath);
  const wb = XLSX.read(buf, { type: "buffer" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);

  let insertedCount = 0;
  let updatedCount = 0;

  for (const row of rows) {
    const rawName = row["Tên nhà hàng"];
    if (!rawName || typeof rawName !== "string" || !rawName.trim()) continue;

    const name = rawName.trim();
    const deliveryTime = row["Thời gian giao hàng"]
      ? String(row["Thời gian giao hàng"]).trim()
      : "";
    const address = row["Địa chỉ giao hàng"]
      ? String(row["Địa chỉ giao hàng"]).trim()
      : "";

    const res = await Restaurant.updateOne(
      { name },
      {
        $set: { deliveryTime, address },
        $setOnInsert: { name },
      },
      { upsert: true }
    );

    if (res.upsertedCount > 0) insertedCount++;
    else if (res.modifiedCount > 0) updatedCount++;
  }

  return {
    shippers: defaultShippers.length,
    restaurantsInserted: insertedCount,
    restaurantsUpdated: updatedCount,
    totalRows: rows.length,
  };
}
