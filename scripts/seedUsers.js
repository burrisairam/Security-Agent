#!/usr/bin/env node
// Seed script to create two admin users in MongoDB
// Usage: node scripts/seedUsers.js

import { MongoClient } from 'mongodb';
import bcrypt from 'bcrypt';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || 'admin';

const users = [
  {
    name: 'Sai',
    email: 'burrisairam7@gmail.com',
    password: 'Sai@123',
    role: 'admin',
  },
  {
    name: 'Ram',
    email: 'sairamburri07@gmail.com',
    password: 'Ram@123',
    role: 'admin',
  },
];

async function upsertUsers() {
  const client = new MongoClient(MONGO_URI);
  try {
    await client.connect();
    console.log('Connected to MongoDB at', MONGO_URI);
    const db = client.db(DB_NAME);
    const col = db.collection('users');

    for (const u of users) {
      const hashed = await bcrypt.hash(u.password, 10);
      const filter = { email: u.email };
      const update = {
        $set: {
          name: u.name,
          email: u.email,
          password: hashed,
          role: u.role,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      };
      const result = await col.updateOne(filter, update, { upsert: true });
      if (result.upsertedId) {
        console.log(`Inserted user ${u.email} with id ${result.upsertedId}`);
      } else if (result.matchedCount) {
        console.log(`Updated existing user ${u.email}`);
      } else {
        console.log(`No-op for ${u.email}`);
      }
    }
    console.log('Seeding complete.');
  } catch (err) {
    console.error('Error seeding users:', err);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

upsertUsers();
