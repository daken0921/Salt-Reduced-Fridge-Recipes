import { GoogleGenAI, Type } from "@google/genai";

async function withRetry<T>(fn: () => Promise<T>, retries: number = 2): Promise<T> {
  let lastError: any;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i < retries) {
        console.warn(`Attempt ${i + 1} failed, retrying...`, err);
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1))); // Exponential backoff
      }
    }
  }
  throw lastError;
}

export async function generateLowSaltRecipes(
  ingredients: string[], 
  seasonings: string[], 
  cuisineType: string,
  cookingMethod: string,
  isBento: boolean,
  servings: number,
  mode: '簡単' | 'こだわり',
  isQuick: boolean = false
) {
  // Support both AI Studio environment and external Vercel deployment
  const apiKey = process.env.GEMINI_API_KEY || (import.meta as any).env?.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Gemini API Key is not set.");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const modeInstruction = mode === '簡単' 
    ? "「簡単レシピモード」：15分以内で作れる、工程が少なくシンプルな調理法のレシピにしてください。"
    : "「こだわりモード」：少し手間がかかっても、素材の味を最大限に引き出し、見た目も華やかな本格的なレシピにしてください。";

  const recipeCount = isQuick ? "1種類" : "3種類";
  const quickInstruction = isQuick ? "【最速モード】出力を最小限にし、YouTube検索キーワードやコスト計算を省いて、レシピの手順のみを簡潔に提供してください。" : "";
  const microwaveInstruction = cookingMethod === '電子レンジ' ? "【最重要：電子レンジ専用】フライパン、鍋、コンロ、トースターなどは一切使わず、耐熱容器と電子レンジのみで完結するレシピにしてください。加熱時間やワット数（600W目安）を明記してください。「炒める」「焼く」「揚げる」といったコンロを連想させる言葉は絶対に使わず、「加熱する」「チンする」「和える」「蒸らす」などの言葉を使ってください。" : "";

  const prompt = `
    以下の食材と調味料「のみ」を使って、美味しい「減塩」レシピを「${recipeCount}」提案してください。
    ${isQuick ? "" : "3つのレシピは、味付けや調理法が重ならないようにバリエーションを持たせてください（例：和え物、蒸し物、煮物など）。"}
    リストにない食材や調味料は一切使用しないでください。
    
    使用可能な食材: ${ingredients.join(", ")}
    使用可能な調味料: ${seasonings.join(", ")}
    料理ジャンル: ${cuisineType}
    調理方法: ${cookingMethod}
    ${microwaveInstruction}
    お弁当用か: ${isBento ? "はい（冷めても美味しく、汁気が少ないレシピにしてください）" : "いいえ"}
    人数: ${servings}人前
    調理モード: ${modeInstruction}
    ${quickInstruction}
    
    条件:
    1. 減塩であることを最優先しつつ、美味しさを損なわない工夫を盛り込んでください。
    2. 手順は簡潔に。
    3. 減塩のコツを3つほど挙げてください。
    ${isQuick ? "" : "4. 1人あたりの推定材料費を算出してください。"}
    ${isQuick ? "" : "5. 各料理について、YouTubeで検索する際に最適なキーワードを4〜5個程度抽出してください（例：食材名、料理名、お弁当、時短など）。"}
  `;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "料理のタイトル" },
              description: { type: Type.STRING, description: "料理の概要" },
              ingredients: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "分量を含む材料リスト"
              },
              steps: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "調理手順"
              },
              saltReductionTips: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "減塩のポイント"
              },
              estimatedCostPerServing: { 
                type: Type.INTEGER, 
                description: "1人あたりの推定材料費（円）" 
              },
              cuisineType: { type: Type.STRING },
              searchKeywords: { type: Type.ARRAY, items: { type: Type.STRING }, description: "YouTube検索用のキーワード" }
            },
            required: ["title", "description", "ingredients", "steps", "saltReductionTips", "cuisineType"]
          }
        }
      }
    });

    return JSON.parse(response.text);
  });
}

export async function generateRecipeImage(title: string, description: string, ingredients: string[]) {
  // Support both AI Studio environment and external Vercel deployment
  const apiKey = process.env.GEMINI_API_KEY || (import.meta as any).env?.VITE_GEMINI_API_KEY;
  if (!apiKey) return null;
  const ai = new GoogleGenAI({ apiKey });

  return withRetry(async () => {
    const imageResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: `A high-quality, appetizing food photography of a dish named "${title}". 
            Description: ${description}. 
            STRICT REQUIREMENT: Only use these ingredients in the visual representation: ${ingredients.join(", ")}. 
            DO NOT include any other major food items or ingredients that are not in the list. 
            The style should be bright, clean, and professional, like a cookbook photo.
            CRITICAL: Do NOT include any text, letters, words, or characters of any kind in the image. The image must be purely visual.`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9",
        },
      },
    });

    for (const part of imageResponse.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  }, 1); // Only 1 retry for images to save time
}
