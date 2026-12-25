const mongoose = require("mongoose");

const foodRequestSchema = new mongoose.Schema({
  food: { type: mongoose.Schema.Types.ObjectId, ref: "Food", required: true },
  ngo: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  status: { type: String, enum: ["pending", "approved", "rejected", "completed"], default: "pending", index: true }
}, { timestamps: true });

foodRequestSchema.index({ food: 1, ngo: 1 }, { unique: true });
foodRequestSchema.index({ ngo: 1, createdAt: -1 });

module.exports = mongoose.models.FoodRequest || mongoose.model("FoodRequest", foodRequestSchema);
