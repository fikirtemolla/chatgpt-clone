import cors from "cors";
import "dotenv/config";

import express from "express";
import db from "./db/db.config.js";
import { errorHandler } from "./src/middleware/error.handler.js";

import mainRouter from "./src/api/main.routes.js";

const app = express();
app.use(cors({ origin: "http://localhost:5175" }));
app.use(express.json());
app.use("/api", mainRouter);
app.use(errorHandler);

async function startServer() {
  try {
    const connection = await db.getConnection();
    connection.release();

    app.listen(5001, (err) => {
      if (err) {
        throw err;
      }
      console.log("Server is running on port http://localhost:5001");
    });
  } catch (error) {
    console.error("Error starting server:", error.message);
  }
}

startServer();
