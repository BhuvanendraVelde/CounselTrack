const mongoose = require("mongoose");
const dns = require("dns");
try { dns.setDefaultResultOrder("ipv4first"); } catch (e) {}

const connectDB = async () => {
  let uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGO_URI (or MONGODB_URI) is not defined in environment variables");
  if (uri.includes("mongodb.net") && !uri.includes("mongodb.net/") && !uri.includes("mongodb.net:")) {
    uri = uri.replace("mongodb.net", "mongodb.net/counseltrack");
  }
  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 20000, family: 4 });
  console.log("MongoDB connected: " + conn.connection.host + "/" + conn.connection.name);
  return conn;
};
module.exports = connectDB;
