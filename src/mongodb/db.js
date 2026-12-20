// This approach is taken from https://github.com/vercel/next.js/tree/canary/examples/with-mongodb
import { MongoClient } from "mongodb";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI ?? "";
const hasValidMongoUri = /^mongodb(\+srv)?:\/\//.test(uri);
const options = {};

mongoose.set("bufferCommands", false);

let client;
let clientPromise;

if (!hasValidMongoUri) {
  console.warn("MongoDB not configured with a valid URI — some features may not work");
} else {
  try {
    if (process.env.NODE_ENV === "development") {
      // In development mode, use a global variable so that the value
      // is preserved across module reloads caused by HMR (Hot Module Replacement).
      if (!global._mongoClientPromise) {
        client = new MongoClient(uri, options);
        global._mongoClientPromise = client.connect().catch((err) => {
          console.warn("MongoDB not connected — some features may not work:", err.message);
          return null;
        });
      }
      clientPromise = global._mongoClientPromise;
    } else {
      // In production mode, it's best to not use a global variable.
      client = new MongoClient(uri, options);
      clientPromise = client.connect().catch((err) => {
        console.warn("MongoDB not connected — some features may not work:", err.message);
        return null;
      });
    }
  } catch (err) {
    console.warn("MongoDB client init failed:", err.message);
  }
}

export const connectMongo = async () => {
  if (!hasValidMongoUri) return;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
  } catch (err) {
    console.warn("MongoDB not connected — some features may not work:", err.message);
  }
};

// Export a module-scoped MongoClient promise. By doing this in a
// separate module, the client
export default clientPromise;
