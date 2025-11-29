// netlify/functions/chat.js
import Groq from "groq-sdk";

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY, // la leerá desde las variables de entorno de Netlify
});

export async function handler(event) {
  try {
    const body = JSON.parse(event.body || "{}");
    const userMessage = body.message || "";
    const history = body.history || [];

    // Mensajes del chat (historial + sistema)
    const messages = [
      {
        role: "system",
        content:
          "Eres un asistente que ayuda a estudiantes a entender su e-portafolio, negocios internacionales y contenido del curso. Responde corto, claro y en español neutro.",
      },
      ...history,
      { role: "user", content: userMessage },
    ];

    // Llamada a Groq (modelo LLaMA 3)
    const completion = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile", // modelo grande, gratuito en Groq :contentReference[oaicite:3]{index=3}
      messages,
    });

    const reply = completion.choices[0]?.message?.content || "No pude generar una respuesta.";

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify({ reply }),
    };
  } catch (err) {
    console.error("Error en función chat:", err);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Error interno del servidor de IA. Intenta más tarde.",
      }),
    };
  }
}
