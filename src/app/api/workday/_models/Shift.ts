import { Connection, Model, Schema, Types } from "mongoose";

export interface IShift {
  _id: Types.ObjectId;
  startTime: string;
  endTime: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

const ShiftSchema = new Schema<IShift>(
  {
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    color: { type: String, default: "#0284c7" },
  },
  { timestamps: true }
);

export function getShiftModel(conn: Connection): Model<IShift> {
  if (conn.models.Shift && conn.models.Shift.schema.path("name")) {
    conn.deleteModel("Shift");
  }
  return (
    (conn.models.Shift as Model<IShift>) ||
    conn.model<IShift>("Shift", ShiftSchema)
  );
}
