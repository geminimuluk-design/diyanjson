export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "API key not set" });

  const { mode, prompt, size, reference, person, clothes } = req.body;

  let finalPrompt = prompt || "";
  const parts = [];

  if (mode === "prompt") {
    finalPrompt = prompt;
  }
  else if (mode === "resize") {
    finalPrompt = `Resize foto ke ukuran ${size}`;
    if (reference) {
      parts.push({ inlineData: { mimeType: "image/png", data: reference.split(",")[1] }});
    }
  }
  else if (mode === "clothes") {
    finalPrompt = `Ubah pakaian sesuai deskripsi: ${prompt}`;
    if (person) {
      parts.push({ inlineData: { mimeType: "image/png", data: person.split(",")[1] }});
    }
    if (clothes) {
      parts.push({ inlineData: { mimeType: "image/png", data: clothes.split(",")[1] }});
    }
  }

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent";
  const payload = {
    contents: [
      { parts: [ { text: finalPrompt }, ...parts ] }
    ],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"]
    }
  };

  const r = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-goog-api-key": apiKey
    },
    body: JSON.stringify(payload)
  });

  const j = await r.json();
  if (!r.ok) return res.status(r.status).json({ error: j });

  // Cari gambar base64 di parts
  const partsOut = j?.candidates?.[0]?.content?.parts || [];
  let imageBase64 = null;
  for (const part of partsOut) {
    if (part.inlineData?.data) {
      imageBase64 = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      break;
    }
  }

  if (!imageBase64) return res.status(500).json({ error: "No image in response", raw:j });

  res.status(200).json({ image: imageBase64 });
}