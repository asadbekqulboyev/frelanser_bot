require("dotenv").config();

const { Telegraf, session } = require("telegraf");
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

// ⭐ RASMIY SESSION — JSON KERAK EMAS
bot.use(session());

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB ulandi"))
  .catch((err) => console.log("MongoDB xato:", err));

startRegister(bot);
testModels(bot);
jobsHandler(bot);
freelancerHandler(bot);
clientHandler(bot);
messagesHandler(bot);
completedHandler(bot);
profileHandler(bot);
adminHandler(bot);

bot.launch();
console.log("Bot ishga tushdi!");

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
