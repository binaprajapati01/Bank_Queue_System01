import bcrypt from "bcrypt";
import mongoose from "mongoose";

await mongoose.connect("mongodb://127.0.0.1:27017/queueSystemDB");

const userSchema = new mongoose.Schema({
  email: String,
  password: String,
});

const User = mongoose.model("users", userSchema);

const hash = await bcrypt.hash("123456", 10);

await User.updateOne(
  { email: "admin@gmail.com" },
  { $set: { password: hash } }
);

console.log("✅ Password reset");
process.exit();
