import mongoose from 'mongoose';

/**
 * A stored congestion forecast, retained so predictions can later be compared with
 * what actually happened (forecast evaluation / accuracy tracking).
 */
const predictionRecordSchema = new mongoose.Schema({
  simId: { type: String, index: true },
  method: { type: String, enum: ['moving_average', 'exponential_smoothing', 'linear_regression'], required: true },
  madeAtSimTime: Number,
  horizonSec: Number,
  metric: { type: String, default: 'congestionIndex' },
  points: [{ offsetSec: Number, value: Number, lower: Number, upper: Number }],
  observed: [{ offsetSec: Number, value: Number }], // filled in later for evaluation
  error: { mae: Number, rmse: Number },
}, { timestamps: true });

export const PredictionRecord = mongoose.model('PredictionRecord', predictionRecordSchema);
export default PredictionRecord;
