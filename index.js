require("dotenv").config();
const { Telegraf } = require("telegraf");
const mongoose = require("mongoose");
const startRegister = require("./handlers/register");
const testModels = require("./handlers/testModels");
const jobsHandler = require("./handlers/jobs");
const freelancerHandler = require("./handlers/freelancer");
const clientHandler = require("./handlers/client");
const messagesHandler = require("./handlers/messages");
const completedHandler = require("./handlers/completed");
const profileHandler = require("./handlers/profile");
const adminHandler = require("./handlers/admin");

const bot = new Telegraf(process.env.BOT_TOKEN);

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB ulandi"))
  .catch((err) => console.log("MongoDB xato:", err));

startRegister(bot); // startRegister handler qo'shildi
testModels(bot); // Testmode handler qo'shildi
jobsHandler(bot); // Jobs handler qo'shildi
freelancerHandler(bot); // Freelancer handler qo'shildi
clientHandler(bot); // Client handler qo'shildi
messagesHandler(bot); // messagesHandler hendler qo'shildi
completedHandler(bot); //completedHandler hendler qo'shildi
profileHandler(bot); // profileHandler
adminHandler(bot); // Admin handler qo'shildi

bot.launch();
console.log("Bot ishga tushdi!");

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
