import mongoose from 'mongoose';

/**
 * A saved geographic area: the search/selection plus the built road network JSON
 * (geometry only — nodes, links). `source` distinguishes real OSM data from the
 * labelled sample fallback so the UI never misrepresents synthetic data as real.
 */
const geographicAreaSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  name: { type: String, required: true, trim: true },
  query: { type: String, default: '' },
  source: { type: String, enum: ['overpass', 'sample'], default: 'overpass' },
  bbox: {
    south: Number, west: Number, north: Number, east: Number,
  },
  center: { lat: Number, lon: Number },
  stats: {
    nodes: Number, links: Number, intersections: Number, signals: Number, lengthKm: Number,
  },
  // the serialized network (RoadNetwork.toClientJSON()) — can be large; stored as Mixed
  network: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });

geographicAreaSchema.index({ owner: 1, name: 1 });

export const GeographicArea = mongoose.model('GeographicArea', geographicAreaSchema);
export default GeographicArea;
