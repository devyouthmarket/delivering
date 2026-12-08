import { Connection, Model, Schema, Types } from "mongoose";

export type BranchName = "Sala" | "Diamond";
export type AssignmentStatusType =
  | "SHIFT"
  | "ABSENT"
  | "ANNUAL_LEAVE"
  | "PERSONAL_MATTER";

export interface IWorkAssignment {
  _id: Types.ObjectId;
  weekStart: string; // YYYY-MM-DD (Monday)
  date: string; // YYYY-MM-DD
  branch: BranchName;
  statusType: AssignmentStatusType;
  shiftId?: Types.ObjectId;
  employeeId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const WorkAssignmentSchema = new Schema<IWorkAssignment>(
  {
    weekStart: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    branch: { type: String, enum: ["Sala", "Diamond"], required: true },
    statusType: {
      type: String,
      enum: ["SHIFT", "ABSENT", "ANNUAL_LEAVE", "PERSONAL_MATTER"],
      default: "SHIFT",
    },
    shiftId: { type: Schema.Types.ObjectId, ref: "Shift", required: false },
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  },
  { timestamps: true }
);

export function getWorkAssignmentModel(
  conn: Connection
): Model<IWorkAssignment> {
  if (
    conn.models.WorkAssignment &&
    !conn.models.WorkAssignment.schema.path("statusType")
  ) {
    conn.deleteModel("WorkAssignment");
  }
  return (
    (conn.models.WorkAssignment as Model<IWorkAssignment>) ||
    conn.model<IWorkAssignment>("WorkAssignment", WorkAssignmentSchema)
  );
}
