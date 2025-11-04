import { GoogleGenAI, Modality, Type } from "@google/genai";
import { ReadingResult, SavedResult, Lesson } from "../types";

// --- API Key Management ---
const primaryApiKey = process.env.API_KEY;
const backupApiKey1 = process.env.GEMINI_API_KEY1;
const backupApiKey2 = process.env.GEMINI_API_KEY2;

const availableApiKeys = [primaryApiKey, backupApiKey1, backupApiKey2].filter((key): key is string => !!key && key.trim() !== '');

if (availableApiKeys.length === 0) {
  console.warn("No Gemini API keys found in environment variables (API_KEY, GEMINI_API_KEY1, GEMINI_API_KEY2). Please provide at least one.");
}

let currentKeyIndex = 0;
/**
 * Gets the next available API key in a round-robin fashion.
 * @returns An API key string, or undefined if none are available.
 */
export const getApiKey = (): string | undefined => {
  if (availableApiKeys.length === 0) {
    return undefined;
  }
  const key = availableApiKeys[currentKeyIndex];
  currentKeyIndex = (currentKeyIndex + 1) % availableApiKeys.length;
  return key;
};
// --- End API Key Management ---

export const generateTextToSpeech = async (text: string, userApiKey?: string): Promise<string | null> => {
  const keyToUse = userApiKey || getApiKey();
  if (!keyToUse) {
    console.error("API Key is not available for TTS.");
    return null;
  }
  const ai = new GoogleGenAI({ apiKey: keyToUse });
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Đọc bài đọc sau đây với giọng một cô giáo người Việt Nam dịu dàng, truyền cảm: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (error) {
    console.error("Error generating speech:", error);
    return null;
  }
};

export const analyzeReading = async (originalText: string, studentText: string, userApiKey?: string): Promise<ReadingResult | null> => {
  const keyToUse = userApiKey || getApiKey();
  if (!keyToUse) {
     console.error("API Key is not available for analysis.");
     return {
        scores: { accuracy: 0, fluency: 0, pronunciation: 0, overall: 0 },
        overallFeedback: "Không thể chấm bài vì thiếu API Key. Vui lòng cung cấp API Key cá nhân ở màn hình đăng nhập.",
        errors: []
     }
  }
  const ai = new GoogleGenAI({ apiKey: keyToUse });
  
  const prompt = `Bạn là một cô giáo dạy tiếng Việt lớp 2, rất thân thiện, dịu dàng và luôn động viên học sinh. Nhiệm vụ của bạn là lắng nghe và nhận xét bài đọc của một bạn nhỏ.

Để khuyến khích và động viên các con, cô hãy cho điểm rộng rãi một chút nhé. Kể cả khi con đọc chưa tốt, điểm số cho mỗi tiêu chí (lưu loát, phát âm, chính xác, tổng thể) cũng nên bắt đầu từ 5 điểm trở lên. Chỉ trong trường hợp con không đọc được chữ nào hoặc đọc quá ít, cô mới cho điểm dưới 5.

Hãy đưa ra nhận xét ở định dạng JSON. Đừng viết gì khác ngoài đối tượng JSON nhé.

Đối tượng JSON phải có cấu trúc như sau:
{
  "overallFeedback": "Hãy viết một lời nhận xét ngắn (2-3 câu), thật tích cực và đáng yêu để động viên con. Con có thể dùng những hình ảnh so sánh vui vẻ, ví dụ 'giọng đọc của con trong như tiếng chuông' hoặc 'con đọc nhanh như một cơn gió'. Nếu có lỗi sai, hãy nhắc nhở thật nhẹ nhàng thôi nhé, ví dụ 'Lần sau con chỉ cần chú ý hơn một chút ở từ... là bài đọc sẽ còn hay hơn nữa đó'.",
  "errorAnalysis": "Một câu phân tích ngắn về dạng lỗi sai phổ biến của con, ví dụ: 'Cô thấy con đôi khi còn nhầm lẫn giữa vần 'an' và 'ang'. Mình cùng chú ý hơn nhé!' hoặc 'Con đọc rất tốt, chỉ cần đọc chậm lại một chút để không bị vấp ở những câu dài là được nè.'. Nếu không có lỗi, hãy viết một lời khen tương tự.",
  "scores": {
      "fluency": cho điểm độ trôi chảy (0-10),
      "pronunciation": cho điểm phát âm tròn vành rõ chữ, đúng dấu thanh (0-10),
      "accuracy": cho điểm đọc đúng chữ, không thêm/bớt từ (0-10),
      "overall": cho điểm chung cho cả bài đọc của con (0-10)
  },
  "errors": [
    {
      "type": "mispronounced" | "skipped" | "added",
      "originalWord": "Từ đúng trong bài. Với lỗi 'added', đừng thêm trường này vào đối tượng JSON.",
      "studentWord": "Từ con đã đọc. Với lỗi 'skipped', đừng thêm trường này vào đối tượng JSON.",
      "contextSentence": "Câu văn trong bài có chứa từ bị lỗi."
    }
  ]
}

Một điều quan trọng nữa cô cần lưu ý: học sinh có thể có giọng đọc theo vùng miền (ví dụ: giọng miền Trung). Cô hãy châm chước và đừng bắt lỗi những khác biệt nhỏ về phát âm do âm hưởng địa phương, miễn là con đọc rõ chữ và không sai sang một từ có nghĩa khác. Hãy tập trung vào việc con có đọc đúng từ, đúng dấu thanh và trôi chảy hay không nhé.

QUAN TRỌNG NHẤT: Tuyệt đối không được liệt kê một từ vào danh sách lỗi nếu học sinh đã đọc đúng từ đó. Ví dụ, nếu từ gốc là "bi" và học sinh cũng đọc là "bi", đừng bao giờ báo đây là lỗi.

Đây là văn bản gốc trong sách:
---
${originalText}
---

Đây là phần ghi âm giọng đọc của con:
---
${studentText}
---

Bây giờ, cô hãy phân tích và cho con kết quả JSON nhé. Cô nhớ chú ý các lỗi về dấu thanh trong tiếng Việt, ví dụ 'ma' khác với 'má', 'mạ', 'mã', 'mả'.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallFeedback: { type: Type.STRING },
            errorAnalysis: { type: Type.STRING },
            scores: {
              type: Type.OBJECT,
              properties: {
                fluency: { type: Type.INTEGER },
                pronunciation: { type: Type.INTEGER },
                accuracy: { type: Type.INTEGER },
                overall: { type: Type.INTEGER },
              },
              required: ['fluency', 'pronunciation', 'accuracy', 'overall']
            },
            errors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  originalWord: { type: Type.STRING },
                  studentWord: { type: Type.STRING },
                  contextSentence: { type: Type.STRING }
                },
                required: ['type', 'contextSentence']
              }
            }
          },
          required: ['overallFeedback', 'scores', 'errors', 'errorAnalysis']
        }
      }
    });

    const jsonString = response.text.trim();
    const result: ReadingResult = JSON.parse(jsonString);
    return result;
  } catch (error) {
    console.error("Error analyzing reading:", error);
    let errorMessage = "Rất tiếc, đã có lỗi xảy ra khi AI chấm điểm. Con vui lòng thử lại nhé.";
    if (error instanceof Error && error.message.toLowerCase().includes('json')) {
        errorMessage = "AI đã trả về một phản hồi không mong muốn. Vui lòng thử lại lần nữa.";
    }
    
    return {
        scores: {
            accuracy: 0,
            fluency: 0,
            pronunciation: 0,
            overall: 0
        },
        overallFeedback: errorMessage,
        errors: []
    }
  }
};


export const getSuggestion = async (
    name: string,
    allLessons: Lesson[],
    userResults: SavedResult[],
    userApiKey?: string
): Promise<string> => {
    const keyToUse = userApiKey || getApiKey();
    if (!keyToUse) {
      console.error("API Key is not available for suggestion.");
      return "Không thể lấy gợi ý vì thiếu API Key.";
    }
    const ai = new GoogleGenAI({ apiKey: keyToUse });

    const lastResult = userResults.length > 0 ? [...userResults].sort((a, b) => b.timestamp - a.timestamp)[0] : null;
    let prompt: string;
    const lessonTitles = allLessons.map(l => l.title);

    if (lastResult) {
        const { lessonTitle, resultData } = lastResult;
        const overallScore = resultData.scores.overall;
        const errorCount = resultData.errors.length;

        prompt = `Bạn là một cô giáo dạy tiếng Việt lớp 2, thân thiện và tâm lý. Học sinh tên là ${name}.
Lần đọc gần đây nhất, em đã đọc bài "${lessonTitle}" và đạt ${overallScore}/10 điểm với ${errorCount} lỗi sai.

Dựa vào kết quả này, hãy gợi ý MỘT bài đọc tiếp theo từ danh sách dưới đây.
- Nếu điểm cao (>=8), hãy gợi ý một bài có độ khó tương đương hoặc khó hơn một chút và khen ngợi em.
- Nếu điểm trung bình (5-7), hãy gợi ý một bài có độ khó tương đương để luyện tập thêm.
- Nếu điểm thấp (<5), hãy gợi ý một bài dễ hơn và động viên em.

Hãy viết một câu gợi ý thật đáng yêu, bao gồm tên bài đọc được in đậm bằng markdown (ví dụ: **Tên bài**) và lý do tại sao con nên đọc bài đó.
Ví dụ: "Chào ${name}! Lần trước con đọc bài "${lessonTitle}" tốt lắm! Mình thử sức với bài **Tên bài** khó hơn một chút nhé! 💪"
Chỉ trả về MỘT câu gợi ý đó thôi.

Danh sách bài đọc để lựa chọn: ${lessonTitles.join(', ')}`;

    } else {
        prompt = `Bạn là một cô giáo dạy tiếng Việt lớp 2, thân thiện. Học sinh tên là ${name} cần gợi ý đọc bài. Hãy chọn MỘT bài từ danh sách sau và viết một câu gợi ý thật đáng yêu, bao gồm tên bài đọc được in đậm bằng markdown (ví dụ: **Tên bài**). Ví dụ: "Chào ${name}! Hôm nay mình đọc bài **Tên bài** nhé, nghe vui lắm đó! 😺". Chỉ trả về câu gợi ý đó thôi. Danh sách: ${lessonTitles.join(', ')}`;
    }
    
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        
        const responseText = response.text.trim();
        return responseText.replace(/^"|"$/g, '');
    } catch (error) {
        console.error("Error getting suggestion:", error);
        return "Gợi ý của AI đang gặp lỗi. Con hãy tự chọn một bài đọc thú vị nhé!";
    }
};
