import fs from "fs";
import express from "express";
import { ragChain } from "./entry.js";

const app = express();

app.use(express.json());

app.get("/", (_, res) => {
  res.send({
    msg: "Server is Live now",
  })
})

app.post("/query", async(req, res) => {
  const { query } = req.body;

  const response = await ragChain(query);

  res.json({
    "response": response
  });
  
})

app.listen(3000, ()=> {
  console.log("Listening on http://localhost:3000")
})