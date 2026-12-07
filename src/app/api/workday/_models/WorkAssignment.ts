import { Connection, Model, Schema, Types } from "mongoose";

export type BranchName = "Sala" | "Diamond";

export interface IWorkAssignment {
  _id: Types.ObjectId;
  weekStart: string; // YYYY-MM-DD (Monday)
  date: string; // YYYY-MM-DD
  branch: BranchName;
  shiftId: Types.ObjectId;
  employeeId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const WorkAssignmentSchema = new Schema<IWorkAssignment>(
  {
    weekStart: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    branch: { type: String, enum: ["Sala", "Diamond"], required: true },
    shiftId: { type: Schema.Types.ObjectId, ref: "Shift", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  },
  { timestamps: true }
);

WorkAssignmentSchema.index(
  { date: 1, branch: 1, shiftId: 1, employeeId: 1 },
  { unique: true }
);

export function getWorkAssignmentModel(
  conn: Connection
): Model<IWorkAssignment> {
  return (
    (conn.models.WorkAssignment as Model<IWorkAssignment>) ||
    conn.model<IWorkAssignment>("WorkAssignment", WorkAssignmentSchema)
  );
}
