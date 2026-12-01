import mongoose, { Schema, Document } from "mongoose";

export interface IShipper extends Document {
  name: string;
  active: boolean;
}

const ShipperSchema = new Schema<IShipper>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Shipper =
  mongoose.models.Shipper || mongoose.model<IShipper>("Shipper", ShipperSchema);
