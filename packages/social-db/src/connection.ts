import mongoose from "mongoose";

let isConnected = false;

export const connectSocialDB = async () => {
  if (isConnected) {
    return;
  }

  if (!process.env.MONGO_URL) {
    throw new Error("MONGO_URL is not defined in env file!");
  }

  try {
    await mongoose.connect(process.env.MONGO_URL);

    isConnected = true;

    console.log("CONNECT TO SOCIAL MONGO DB 🎉 !!!!");
  } catch (error) {
    console.log(error);
    throw error;
  }
};
