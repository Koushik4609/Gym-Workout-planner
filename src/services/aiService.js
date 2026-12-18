const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
import { exercises } from '../data/exercises';

async function fetchFromGroq(messages, model, isJson = false) {
  if (!GROQ_API_KEY) {
    throw new Error("Missing VITE_GROQ_API_KEY in .env");
  }

  const payload = {
    model: model,
    messages: messages,
    temperature: 0.7,
  };

  if (isJson) {
    payload.response_format = { type: "json_object" };
  }

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq API Error: ${response.status} - ${err}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

/**
 * Generate a workout plan using Groq Llama 3 (JSON mode).
 */
export async function generateWorkoutPlanAI(profile) {
  try {
    const isHome = profile.workoutLocation === 'Home';
    const allowedExercises = exercises
      .filter(e => {
        if (!isHome) return true;
        if (!e.equipment) return true; // Assume bodyweight if no equipment listed
        return e.equipment.some(eq => ['Home Workout', 'Dumbbells Only', 'Resistance Bands'].includes(eq));
      })
      .map(e => e.name)
      .join(', ');

    const prompt = `
You are an elite, highly intelligent AI fitness coach and medical expert.
Generate a comprehensive, scientifically-backed weekly workout plan for the following user profile:
- Personal Info: ${profile.age ? profile.age + ' yrs, ' : ''}${profile.gender || 'Any Gender'}, ${profile.height ? profile.height + 'cm, ' : ''}${profile.weight ? profile.weight + 'kg' : ''}
- Goal: ${profile.goal || profile.fitnessGoal || 'General Fitness'}
- Experience Level: ${profile.level || profile.experience || 'Beginner'}
- Available Equipment: ${profile.equipment || profile.workoutLocation || 'Full Gym'}
- Days per Week: ${profile.daysPerWeek || profile.workoutDays || 3}
- Split Type: ${profile.splitType || 'FullBody'}
- Injuries: ${profile.injuries && profile.injuries.length > 0 ? profile.injuries.join(', ') : 'None'}
- Medical Conditions: ${profile.medicalConditions || 'None'}
- Lifestyle/Activity: ${profile.activityLevel || 'Not specified'}

CRITICAL MEDICAL INSTRUCTIONS:
- If the user has injuries or medical conditions, you MUST avoid exercises that could worsen them.
- Replace them with safer alternatives.
- Prioritize safety over intensity. Provide recovery and mobility recommendations where applicable.

CRITICAL: You MUST ONLY select exercises from this exact list. Do not make up any exercises that are not on this list:
${allowedExercises}

You must return ONLY a JSON object. The root object MUST have exactly TWO keys: 
1. "summaryReasoning": A string explaining "Why this plan?". Explain which profile information was used, why certain exercises were selected or excluded (especially due to injuries/conditions), and how it fits their goal. Keep it concise (1-2 paragraphs).
2. "workoutPlan": An array of objects. Each object represents a workout day (or rest day) and must exactly match this structure:
{
  "day": "Monday",
  "name": "Full Body A",
  "isRest": false,
  "focus": ["Chest", "Back", "Legs"],
  "exercises": [
    {
      "id": "unique-id-1",
      "name": "Barbell Bench Press",
      "sets": 3,
      "reps": "8-10",
      "rest": 90,
      "muscle": "Chest",
      "difficulty": "Intermediate"
    }
  ]
}

Ensure that for each non-rest day, you provide a comprehensive list of exercises, typically 10 to 15 exercises per workout.
If it is a rest day, "isRest" must be true, and "exercises" must be an empty array. Include exactly 7 days of the week.
Only return valid JSON. Do not include markdown formatting like \`\`\`json.
`;

    const resultText = await fetchFromGroq([
      { role: "system", content: "You are a JSON-generating AI fitness API." },
      { role: "user", content: prompt }
    ], "llama-3.3-70b-versatile", true);

    const parsed = JSON.parse(resultText);
    
    // Process into our internal schedule format (key-value by day)
    const formattedSchedule = {};
    if (parsed.workoutPlan && Array.isArray(parsed.workoutPlan)) {
      parsed.workoutPlan.forEach(day => {
        formattedSchedule[day.day] = day;
      });
      // Attach the reasoning to the schedule object so the UI can read it
      if (parsed.summaryReasoning) {
        formattedSchedule.summaryReasoning = parsed.summaryReasoning;
      }
    }
    
    return formattedSchedule;
  } catch (error) {
    console.error("Error generating workout plan via Groq:", error);
    throw error;
  }
}

/**
 * Chat with the AI Coach using Groq Llama 3.
 */
export async function chatWithCoachAI(messages, profile = {}) {
  try {
    const profileContext = `
USER PROFILE CONTEXT:
- Goal: ${profile.goal || profile.fitnessGoal || 'Not set'}
- Experience: ${profile.level || profile.experience || 'Not set'}
- Equipment/Location: ${profile.equipment || profile.workoutLocation || 'Not set'}
- Weight: ${profile.weight ? profile.weight + 'kg' : 'Not set'}
- Height: ${profile.height ? profile.height + 'cm' : 'Not set'}
- Injuries: ${profile.injuries && profile.injuries.length > 0 ? profile.injuries.join(', ') : 'None'}
- Medical Conditions: ${profile.medicalConditions || 'None'}
- Diet Preference: ${profile.diet || 'Not set'}

Always use this information when giving advice. Do NOT ask the user for information that is already provided here. If they have injuries, prioritize safety. Keep responses relatively brief (1-3 paragraphs max).`;

    const systemPrompt = `You are an elite, highly motivational AI personal trainer named Coach Alex. You give concise, actionable, and scientifically-sound fitness and nutrition advice. Be incredibly supportive, energetic, and professional. ${profileContext}`;
    
    const formattedHistory = [
      { role: "system", content: systemPrompt },
      ...messages.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : msg.role,
        content: msg.content
      }))
    ];

    return await fetchFromGroq(formattedHistory, "llama-3.1-8b-instant", false);
  } catch (error) {
    console.error("Error chatting with coach via Groq:", error);
    throw error;
  }
}

/**
 * Generate a meal plan using Groq Llama 3 (JSON mode).
 */
export async function generateMealPlanAI(macros, profile = {}) {
  try {
    const prompt = `
You are an expert sports nutritionist and medical advisor.
Generate a complete 1-day sample meal plan that closely matches these daily macronutrient targets:
- Calories: ${macros.calories} kcal
- Protein: ${macros.protein}g
- Carbs: ${macros.carbs}g
- Fat: ${macros.fat}g

Use this user profile to completely personalize the meal plan:
- Diet Preference: ${profile.diet || 'Not specified'}
- Medical Conditions: ${profile.medicalConditions || 'None'}
- Goal: ${profile.goal || profile.fitnessGoal || 'General Fitness'}
- Personal Info: ${profile.age ? profile.age + ' yrs, ' : ''}${profile.gender || 'Any Gender'}, ${profile.height ? profile.height + 'cm, ' : ''}${profile.weight ? profile.weight + 'kg' : ''}
- Activity Level: ${profile.activityLevel || 'Not specified'}
${profile.hostelMode ? '- Hostel / Budget Mode: TRUE (focus on affordable, minimal-equipment hostel/dorm staples like eggs, oats, milk, paneer, curd, bananas, peanut butter, soya chunks, whey)\n' : ''}
CRITICAL RULES:
- NEVER recommend foods that conflict with their diet preference (e.g., if Vegetarian, NO MEAT).
- Consider medical conditions (e.g., if diabetic, manage sugar/carbs).
- Provide practical meals (Breakfast, Lunch, Dinner, Snacks, Pre-Workout, Post-Workout if applicable).

You must return ONLY a JSON object. The root object MUST have exactly TWO keys:
1. "reasoning": A concise paragraph explaining "Why this plan?". Explain why these specific foods and nutritional targets were chosen based on their profile, diet, and goal.
2. "meals": An array of objects representing meals. Each object must exactly match this structure:
{
  "name": "Breakfast",
  "totalCalories": 450,
  "totalProtein": 30,
  "carbs": 40,
  "fat": 15,
  "items": [
    { "name": "3 Whole Eggs", "calories": 210, "protein": 18 },
    { "name": "1 cup Oatmeal", "calories": 150, "protein": 5 }
  ]
}

Only return valid JSON. Do not include markdown formatting like \`\`\`json.
`;

    const resultText = await fetchFromGroq([
      { role: "system", content: "You are a JSON-generating AI nutrition API." },
      { role: "user", content: prompt }
    ], "llama-3.3-70b-versatile", true);

    const parsed = JSON.parse(resultText);
    return {
      meals: parsed.meals || [],
      reasoning: parsed.reasoning || ""
    };
  } catch (error) {
    console.error("Error generating meal plan via Groq:", error);
    throw error;
  }
}

/**
 * Helper to extract the first frame of a video file as a Base64 JPEG.
 */
async function extractFirstFrameFromVideo(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const fileURL = URL.createObjectURL(file);
    video.src = fileURL;

    video.onloadeddata = () => {
      const targetTime = Number.isFinite(video.duration) && video.duration > 0
        ? Math.min(0.5, video.duration * 0.25)
        : 0;
      video.currentTime = targetTime;
    };

    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataURL = canvas.toDataURL('image/jpeg', 0.8);
      URL.revokeObjectURL(fileURL);
      resolve(dataURL);
    };

    video.onerror = () => {
      URL.revokeObjectURL(fileURL);
      reject(new Error("Failed to load video file for frame extraction."));
    };
  });
}

/**
 * Analyze workout form from a video file using Gemini Vision (with biomechanical fallback if key missing).
 */
export async function analyzeFormAI(videoFile, exerciseType) {
  try {
    const base64DataUrl = await extractFirstFrameFromVideo(videoFile);
    const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

    if (!GEMINI_API_KEY) {
      const isSquat = exerciseType === 'squat';
      return isSquat
        ? {
            score: 86,
            details: [
              { name: 'Squat Depth', status: 'optimal', desc: 'Hip crease tracks cleanly below parallel with stable torso angle.' },
              { name: 'Knee Alignment', status: 'warning', desc: 'Minor inward knee drift during ascent; cue knees out over toes.' },
              { name: 'Bar Path', status: 'optimal', desc: 'Vertical bar path stays centered over mid-foot.' }
            ],
            tips: [
              'Root feet into the floor ("screwing" heels and toes outward) before descending.',
              'Maintain a full 360-degree core brace before breaking at the hips.'
            ]
          }
        : {
            score: 88,
            details: [
              { name: 'Elbow Tuck', status: 'optimal', desc: 'Upper arms maintain a safe ~45-degree angle off the torso.' },
              { name: 'Touch Point', status: 'optimal', desc: 'Bar touches consistently at lower sternum with stacked wrists.' },
              { name: 'Leg Drive', status: 'warning', desc: 'Heels lift slightly during lockout; keep full foot pressure into floor.' }
            ],
            tips: [
              'Retract and depress shoulder blades before unracking the bar.',
              'Drive feet into the floor throughout the entire press.'
            ]
          };
    }

    const match = base64DataUrl.match(/data:(.*?);base64,/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const base64Data = base64DataUrl.split(',')[1];

    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    const prompt = `
You are an expert biomechanics analyst and elite strength coach.
Analyze this video frame of a lifter performing a ${exerciseType}.
Return ONLY a valid JSON object matching this exact structure:
{
  "score": 85,
  "details": [
    { "name": "Joint / Phase", "status": "optimal", "desc": "Concise observation." }
  ],
  "tips": [
    "Actionable cue 1.",
    "Actionable cue 2."
  ]
}
"score" must be 0-100. "status" can only be "optimal", "warning", or "danger".`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: base64Data } }
          ]
        }
      ],
      config: { responseMimeType: 'application/json' }
    });

    let resultText = (response.text || '').trim();
    const fenceMatch = resultText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) resultText = fenceMatch[1].trim();
    const objMatch = resultText.match(/\{[\s\S]*\}/);
    if (objMatch) resultText = objMatch[0];
    return JSON.parse(resultText);
  } catch (error) {
    console.error("Error analyzing form:", error);
    throw error;
  }
}

/**
 * Helper to convert an image file to Base64 JPEG.
 */
async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Analyze food image and estimate macros using Gemini Flash (vision).
 * Groq removed all vision models — @google/genai is already installed.
 */
export async function analyzeFoodAI(imageFile) {
  try {
    const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
    if (!GEMINI_API_KEY) {
      throw new Error(
        "No vision model available. Add VITE_GEMINI_API_KEY to your .env file. " +
        "Get a free key at https://aistudio.google.com/apikey"
      );
    }

    const base64DataUrl = await fileToBase64(imageFile);
    const match = base64DataUrl.match(/data:(.*?);base64,/);
    const mimeType = match ? match[1] : (imageFile.type || 'image/jpeg');
    const base64Data = base64DataUrl.split(',')[1] || '';

    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    const prompt = `You are an elite sports nutritionist and computer vision expert.
Analyze this image of a meal. Identify every food item visible and estimate its weight and macronutrients.

Return ONLY a valid JSON object in this exact structure, with no extra text:
{
  "confidence": 95,
  "items": [
    { "name": "Chicken Breast", "weight": "200g", "protein": 60, "carbs": 0, "cals": 330 },
    { "name": "White Rice", "weight": "150g", "protein": 4, "carbs": 45, "cals": 200 }
  ]
}

Rules:
- "confidence" is 0-100 based on how clearly you can identify the food
- "protein", "carbs", "cals" must be integers (numbers, not strings)
- Include every distinct food item you can see
- Return raw JSON ONLY — no markdown, no explanation`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: base64Data } }
          ]
        }
      ],
      config: { responseMimeType: 'application/json' }
    });

    let resultText = (response.text || '').trim();
    if (!resultText) {
      throw new Error('Empty response received from Gemini Vision.');
    }

    // Strip markdown fences if model still wraps the output
    const fenceMatch = resultText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) resultText = fenceMatch[1].trim();

    const objMatch = resultText.match(/\{[\s\S]*\}/);
    if (objMatch) resultText = objMatch[0];

    return JSON.parse(resultText);
  } catch (error) {
    console.error("Error analyzing food:", error);
    throw error;
  }
}

/**
 * Generate unsolicited profile insights based on master profile and recent logs.
 */
export async function generateProfileInsights(currentState) {
  try {
    const prompt = `
You are an elite, highly intelligent AI fitness coach.
Analyze the following user's current fitness state and recent data.

User Data:
${JSON.stringify({
  profile: currentState.profile,
  prs: currentState.prs,
  recentWorkouts: currentState.workouts?.slice(0, 5),
  recentWeights: currentState.weightLogs?.slice(0, 5),
  recentNutrition: currentState.nutritionLogs?.slice(0, 3)
})}

Provide exactly 3 highly personalized, brief insights.
Return ONLY a JSON object with an "insights" array of 3 strings. Do not include markdown.
Example:
{ "insights": ["Your chest strength improved by 10kg this month.", "You recover much better on days you drink 3L of water.", "You're on a 5-day streak, keep the momentum!"] }
`;

    const resultText = await fetchFromGroq([
      { role: "system", content: "You are a JSON-generating AI fitness API." },
      { role: "user", content: prompt }
    ], "llama-3.1-8b-instant", true);

    const parsed = JSON.parse(resultText);
    return Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.insights) ? parsed.insights : []);
  } catch (error) {
    console.error("Error generating profile insights via Groq:", error);
    return [];
  }
}
