const mongoose = require('mongoose');
const config = require('./src/config');
const { createApp } = require('./src/app');

async function main() {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  } catch (err) {
    console.error(`\nCould not connect to MongoDB at ${config.mongoUri}\n${err.message}\n`);
    console.error('Start MongoDB (or set MONGODB_URI in backend/.env to a MongoDB Atlas URL) and try again.');
    process.exit(1);
  }
  console.log('MongoDB connected.');

  const server = createApp().listen(config.port, () => {
    const { engineInfo } = require('./src/services/analysis');
    console.log(`BriefReady running at http://localhost:${config.port}  (analysis engine: ${engineInfo()})`);
  });

  const stop = () => server.close(() => mongoose.connection.close().then(() => process.exit(0)));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main();
