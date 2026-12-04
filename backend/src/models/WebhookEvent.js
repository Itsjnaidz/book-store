
const mongoose = require("mongoose");

const webhookEventSchema = new mongoose.Schema(
  {
    // Unique gateway event identifier.
    eventId: {
      type: String,
      required: true,
      unique: true,
    },

    // Which payment provider generated this event.
    provider: {
      type: String,
      enum: ["mock", "paymongo", "maya"],
      default: null,
    },

    // Normalized webhook event information.
    type: {
      type: String,
      required: true,
    },

    sessionId: {
      type: String,
      default: null,
    },

    // Original gateway payload for auditing.
    payload: {
      type: mongoose.Schema.Types.Mixed,
    },

    // Processing status.
    processed: {
      type: Boolean,
      default: false,
    },

    processedAt: {
      type: Date,
      default: null,
    },

    // Retry tracking.
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now,
    },

    lastError: {
      type: String,
      default: "",
    },

    note: {
      type: String,
      default: "",
    },

    // Temporary worker lock.
    // A stale lock can be recovered after a worker crash.
    lockedAt: {
      type: Date,
      default: null,
    },

    lockToken: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Helps workers locate pending events.
webhookEventSchema.index({
  provider: 1,
  processed: 1,
  nextAttemptAt: 1,
  createdAt: 1,
});

module.exports = mongoose.model(
  "WebhookEvent",
  webhookEventSchema
);
