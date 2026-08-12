import mongoose from 'mongoose';

/**
 * @module OTP
 * @description Stores temporary OTP codes for verification with automatic TTL deletion
 */
const otpSchema = new mongoose.Schema({
  /**
   * @field email
   * @type {String}
   * @required true
   * @description Recipient's email address
   */
  email: {
    type: String,
    required: true,
    index: true
  },
  /**
   * @field otp
   * @type {String}
   * @required true
   * @description The generated 6-digit numeric OTP code
   */
  otp: {
    type: String,
    required: true
  },
  /**
   * @field createdAt
   * @type {Date}
   * @default Date.now
   * @description Date of creation, used by Mongoose TTL index to automatically delete records after 5 minutes
   */
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 300 // Automatically deletes from DB after 300 seconds (5 minutes)
  }
});

export default mongoose.model('OTP', otpSchema);
