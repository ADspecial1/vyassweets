import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

const MONGO_URI = process.env['MONGO_URI'];
if (!MONGO_URI) {
  process.stderr.write('MONGO_URI is required\n');
  process.exit(1);
}

await mongoose.connect(MONGO_URI);
const admins = await User.find({ role: 'admin' }, 'email').lean();
await mongoose.disconnect();

if (admins.length === 0) {
  process.stderr.write('verifyAdmin: NO admin users in this DB — admin login will 403\n');
  process.exit(1);
}

process.stdout.write(`verifyAdmin: ${admins.length} admin(s): ${admins.map((a) => a.email).join(', ')}\n`);
process.exit(0);
