import fs from 'fs';
import { MongoClient } from 'mongodb';

// read .env
process.loadEnvFile();

const DOWNLOADS = 'node-server/downloads';

// check mongo url
if (!process.env.MONGO_URI) {
  console.log('Error: MONGO_URI missing in .env');
  process.exit(1);
}

const client = new MongoClient(process.env.MONGO_URI);

try {
  // connect mongodb
  console.log('Connecting to MongoDB...');
  await client.connect();
  console.log('Connected');

  const db = client.db('bank_poc');
  const collection = db.collection('transactions');

  // read each file
  const files = fs.readdirSync(DOWNLOADS);
  for (const fileName of files) {
    console.log('Reading:', fileName);
    const text = fs.readFileSync(DOWNLOADS + '/' + fileName, 'utf8');
    const lines = text.split('\n');

    // skip header line
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line === '') {
        continue;
      }

      const parts = line.split(',');
      const txn = {
        txn_id: parts[0],
        date: parts[1],
        description: parts[2],
        amount: Number(parts[3]),
        type: parts[4],
        file: fileName,
      };

      // check duplicate
      const existing = await collection.findOne({ txn_id: txn.txn_id });
      if (existing) {
        console.log('Skip:', txn.txn_id);
      } else {
        await collection.insertOne(txn);
        console.log('Saved:', txn.txn_id);
      }
    }
  }
} catch (error) {
  console.log('Error:', error.message);
} finally {
  // close mongodb
  await client.close();
  console.log('Connection closed');
}
