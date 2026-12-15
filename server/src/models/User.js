import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const settingsSchema = new mongoose.Schema({
  defaultAreaId: { type: mongoose.Schema.Types.ObjectId, ref: 'GeographicArea', default: null },
  defaultCamera: { type: String, enum: ['perspective', 'top', 'chase'], default: 'perspective' },
  simSpeed: { type: Number, default: 1 },
  heatmap: { type: Boolean, default: true },
  notifications: { type: Boolean, default: true },
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['viewer', 'operator', 'admin'], default: 'operator' },
  settings: { type: settingsSchema, default: () => ({}) },
}, { timestamps: true });

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, 10);
};

userSchema.methods.verifyPassword = function verifyPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id, name: this.name, email: this.email, role: this.role,
    settings: this.settings, createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
export default User;
