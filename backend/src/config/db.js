const mongoose = require('mongoose');

// Connects to MongoDB using MONGO_URI from .env. Exits the process if the
// database is unreachable, because the API cannot work without it.
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error(`MongoDB connection failed: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
