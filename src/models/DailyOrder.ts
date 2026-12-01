import mongoose, { Schema, Document } from "mongoose";

export type BranchType = "Sala" | "Diamond";
export type DeliveryStatus = "pending" | "delivering" | "delivered";
export type StockStatus = "du" | "het";

export interface IOrderItem {
  _id?: mongoose.Types.ObjectId;
  name: string;
  quantity: number;
  unit: string;
  salaQty: number;
  diamondQty: number;
  isCarryover?: boolean;
  carriedFromDate?: string;
  carriedOverToNextDay?: boolean;
}

export interface IDailyOrder extends Document {
  date: string; // YYYY-MM-DD
  restaurantId?: mongoose.Types.ObjectId;
  restaurantName: string;
  deliveryTime: string;
  address: string;
  branch: BranchType;
  shipper: string;
  status: DeliveryStatus;
  items: IOrderItem[];
}

const OrderItemSchema = new Schema<IOrderItem>({
  name: { type: String, required: true, trim: true },
  quantity: { type: Number, default: 1 },
  unit: { type: String, default: "thùng", trim: true },
  salaQty: { type: Number, default: 0 },
  diamondQty: { type: Number, default: 0 },
  isCarryover: { type: Boolean, default: false },
  carriedFromDate: { type: String, default: "" },
  carriedOverToNextDay: { type: Boolean, default: false },
});

const DailyOrderSchema = new Schema<IDailyOrder>(
  {
    date: { type: String, required: true, index: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant" },
    restaurantName: { type: String, required: true, trim: true },
    deliveryTime: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    branch: { type: String, enum: ["Sala", "Diamond"], default: "Sala" },
    shipper: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["pending", "delivering", "delivered"],
      default: "pending",
    },
    items: { type: [OrderItemSchema], default: [] },
  },
  { timestamps: true }
);

DailyOrderSchema.index({ date: 1, restaurantName: 1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.DailyOrder) {
  delete mongoose.models.DailyOrder;
}

export const DailyOrder =
  mongoose.models.DailyOrder || mongoose.model<IDailyOrder>("DailyOrder", DailyOrderSchema);
