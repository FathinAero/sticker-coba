exports.handler = async (event) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return { statusCode: 500, body: "Missing OPENAI_API_KEY env var" };
    }

    // Random seed + RNG
    const seed = (cryptoRandomU32());
    const rng = mulberry32(seed);

    // Subjects: hewan + benda + makhluk (bisa kamu tambah sesukamu)
    const subjects = [
      "a bunny", "a pig", "a cow", "a fish", "a cat", "a bear",
      "a tiny ghost", "a star creature", "a mushroom friend", "a potion bottle",
      "a planet mascot", "a leaf spirit", "a chick", "a turtle", "a hamster",
      "a strawberry", "a bread bun", "a cupcake", "a cloud", "a tiny dragon"
    ];
    const subject = pick(rng, subjects);

    // One consistent “style bible” prompt (ini kunci style sama)
    const style = `
Cute pastel chibi sticker illustration, soft airbrush shading, subtle warm lineart,
big glossy shiny eyes, tiny mouth, gentle blush, clean silhouette,
thick white sticker border, soft drop shadow, centered composition,
transparent background, high quality, no text, no watermark.
`.trim();

    const prompt = `${style}\nSubject: ${subject}.`;

    // OpenAI Images API: POST /v1/images/generations :contentReference[oaicite:4]{index=4}
    // Params: model/background/output_format/quality/size :contentReference[oaicite:5]{index=5}
    const resp = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-image-1",
        prompt,
        size: "1024x1024",
        background: "transparent",
        output_format: "png",
        quality: "high"
      })
    });

    if (!resp.ok) {
      const t = await resp.text();
      return { statusCode: resp.status, body: t || "Image API error" };
    }

    const json = await resp.json();
    const b64 = json?.data?.[0]?.b64_json;
    if (!b64) {
      return { statusCode: 500, body: "No image returned" };
    }

    const safe = subject.replace(/[^a-z0-9]+/gi, "-").toLowerCase().replace(/^-+|-+$/g,"");
    const name = `sticker-${safe}-seed${seed}`;

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      },
      body: JSON.stringify({
        seed,
        subject,
        name,
        image: `data:image/png;base64,${b64}`
      })
    };
  } catch (e) {
    return { statusCode: 500, body: String(e?.message || e) };
  }
};

// ---------- helpers ----------
function cryptoRandomU32(){
  // Netlify Functions (Node 18+) usually has crypto global
  try{
    const u = new Uint32Array(1);
    require("crypto").randomFillSync(u);
    return u[0] >>> 0;
  }catch{
    return (Math.random() * 0xFFFFFFFF) >>> 0;
  }
}
function mulberry32(seed){
  let t = seed >>> 0;
  return function(){
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  }
}
function pick(rng, arr){ return arr[Math.floor(rng()*arr.length)]; }
