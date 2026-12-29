const mongoose = require('mongoose');

const captchaChallengeSchema = new mongoose.Schema(
  {
    challengeId: { type: String, required: true, unique: true, index: true },
    answerHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    used: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Auto-clean expired CAPTCHA challenges after 15 minutes
captchaChallengeSchema.index({ createdAt: 1 }, { expireAfterSeconds: 900 });

module.exports = mongoose.model('CaptchaChallenge', captchaChallengeSchema);
