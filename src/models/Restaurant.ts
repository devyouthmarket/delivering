import mongoose, { Schema, Document } from "mongoose";

export interface IRestaurant extends Document {
  name: string;
  deliveryTime: string;
  address: string;
}

const RestaurantSchema = new Schema<IRestaurant>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    deliveryTime: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

export const Restaurant =
  mongoose.models.Restaurant || mongoose.model<IRestaurant>("Restaurant", RestaurantSchema);
