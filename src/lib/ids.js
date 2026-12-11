import mongoose from "mongoose";
import { ApiError } from "./errors";

export function parseObjectId(value) {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(404, "Not found.");
  return value;
}