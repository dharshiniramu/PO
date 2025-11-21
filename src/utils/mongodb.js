import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI;
const DATABASE_NAME = process.env.DATABASE_NAME;
const COLLECTION_NAME = process.env.COLLECTION_NAME;

let client;
let db;

export async function connectToDatabase() {
  if (client && db) {
    return { client, db };
  }

  // Check if environment variables are set
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not set. Please check your .env file.');
  }
  if (!DATABASE_NAME) {
    throw new Error('DATABASE_NAME environment variable is not set. Please check your .env file.');
  }
  if (!COLLECTION_NAME) {
    throw new Error('COLLECTION_NAME environment variable is not set. Please check your .env file.');
  }

  try {
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    db = client.db(DATABASE_NAME);
    console.log('Connected to MongoDB successfully');
    return { client, db };
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
    if (error.message.includes('ECONNREFUSED')) {
      throw new Error('Cannot connect to MongoDB. Please ensure MongoDB is running on localhost:27017');
    }
    throw error;
  }
}

export async function savePODetails(poData) {
  try {
    const { db } = await connectToDatabase();
    const collection = db.collection(COLLECTION_NAME);
    
    const result = await collection.insertOne(poData);
    console.log('PO details saved successfully:', result.insertedId);
    return result;
  } catch (error) {
    console.error('Error saving PO details:', error);
    throw error;
  }
}

export async function getAllPODetails() {
  try {
    const { db } = await connectToDatabase();
    const collection = db.collection(COLLECTION_NAME);
    
    const poDetails = await collection.find({}).sort({ s_no: 1 }).toArray();
    console.log('Retrieved PO details:', poDetails.length, 'records');
    return poDetails;
  } catch (error) {
    console.error('Error retrieving PO details:', error);
    throw error;
  }
}

export async function closeConnection() {
  if (client) {
    await client.close();
    console.log('MongoDB connection closed');
  }
}

