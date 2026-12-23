
const express = require("express");
const OpenAI = require("openai");
const path = require("path");

const app = express();

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Проверка сервера
app.get("/api/health", (req, res) => {
  res.json({ status: "Brainday is running" });
});

// Настройки ИИ
const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL || "gpt-6.3-astra";
const IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare";

// ИИ-чат
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Напиши сообщение"
      });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-20).map(item => ({
          role: item.role === "assistant" ? "assistant" : "user",
          content: String(item.content || "").slice(0, 10000)
        }))
      : [];

    const response = await openai.responses.create({
      model: CHAT_MODEL,
      instructions:
        "Ты Brainday — умный, дружелюбный ИИ-помощник. " +
        "Отвечай на русском, если пользователь пишет по-русски. " +
        "Помогай с вопросами, программированием, математикой, " +
        "учёбой, текстами и объяснениями. " +
        "Старайся давать точные, полезные и понятные ответы. " +
        "Не выдумывай факты, если не знаешь ответа. " +
        "Используй Markdown для форматирования и кода.",
      input: [
        ...safeHistory,
        {
          role: "user",
          content: message.trim().slice(0, 10000)
        }
      ]
    });

    res.json({
      answer: response.output_text || "ИИ не смог сформировать ответ."
    });

  } catch (error) {
    console.error("Brainday chat error:", error.message);

    res.status(500).json({
      error: "Ошибка ИИ. Проверь API-ключ, баланс и доступность модели."
    });
  }
});

// Генерация изображений
app.post("/api/image", async (req, res) => {
  try {
    const { prompt } = req.body;

    if (typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        error: "Опиши изображение, которое хочешь создать"
      });
    }

    const result = await openai.images.generate({
      model: IMAGE_MODEL,
      prompt: prompt.trim().slice(0, 4000),
      size: "1024x1024",
      quality: "medium"
    });

    const imageBase64 = result.data?.[0]?.b64_json;

    if (!imageBase64) {
      throw new Error("Image was not returned");
    }

    res.json({
      image: "data:image/png;base64," + imageBase64
    });

  } catch (error) {
    console.error("Brainday image error:", error.message);

    res.status(500).json({
      error: "Не удалось создать изображение. Проверь API и доступ к модели."
    });
  }
});

// Страница ошибки API
app.use((err, req, res, next) => {
  console.error(err.message);

  res.status(500).json({
    error: "Внутренняя ошибка сервера"
  });
});

const PORT = process.env.PORT || 10000;

app.listen(PORT, () => {
  console.log("Brainday AI started on port " + PORT);
});
