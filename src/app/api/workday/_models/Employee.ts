import { Connection, Model, Schema, Types } from "mongoose";

export type EmployeeRole = "cashier" | "shipper";

export interface IEmployee {
  _id: Types.ObjectId;
  name: string;
  role: EmployeeRole;
  phone?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const EmployeeSchema = new Schema<IEmployee>(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ["cashier", "shipper"], required: true },
    phone: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export function getEmployeeModel(conn: Connection): Model<IEmployee> {
  return (
    (conn.models.Employee as Model<IEmployee>) ||
    conn.model<IEmployee>("Employee", EmployeeSchema)
  );
}
