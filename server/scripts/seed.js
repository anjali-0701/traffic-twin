/**
 * Seed script — creates a demo user and a saved sample area so a fresh database
 * has something to sign in with. Safe to re-run (idempotent on the demo email).
 *
 *   npm run seed            (from the server/ folder, or `npm run seed` at root)
 *
 * Requires a working database (MONGODB_URI or USE_MEMORY_DB — though memory-server
 * data does not persist across processes, so seeding it is only useful in-process).
 */
import { connectDB, disconnectDB, dbReady } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { GeographicArea } from '../src/models/GeographicArea.js';
import { RoadNetwork } from '../src/core/RoadNetwork.js';
import { generateSampleNetwork } from '../src/services/sampleNetwork.js';

const DEMO = { name: 'Demo Operator', email: 'operator@traffictwin.dev', password: 'traffictwin123' };

async function main() {
  await connectDB();
  if (!dbReady()) {
    console.error('No database connection — cannot seed. Set MONGODB_URI or USE_MEMORY_DB.');
    process.exit(1);
  }

  let user = await User.findOne({ email: DEMO.email });
  if (!user) {
    user = new User({ name: DEMO.name, email: DEMO.email, role: 'operator' });
    await user.setPassword(DEMO.password);
    await user.save();
    console.log(`✅ Created demo user: ${DEMO.email} / ${DEMO.password}`);
  } else {
    console.log(`ℹ️  Demo user already exists: ${DEMO.email}`);
  }

  const sample = generateSampleNetwork({ areaName: 'Sample Grid (synthetic)' });
  const net = RoadNetwork.build(sample.elements, { bbox: sample.bbox, source: 'sample', areaName: sample.areaName });
  const exists = await GeographicArea.findOne({ owner: user._id, name: net.meta.area });
  if (!exists) {
    await GeographicArea.create({
      owner: user._id, name: net.meta.area, source: 'sample',
      bbox: net.bbox, center: net.meta.center, stats: net.meta.stats, network: net.toClientJSON(),
    });
    console.log('✅ Saved a sample area for the demo user.');
  }

  await disconnectDB();
  console.log('Done.');
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
