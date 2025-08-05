
import { GoogleGenAI, Type } from "@google/genai";
import type { EnergyDataPoint, GeminiResponse } from '../types';

if (!process.env.API_KEY) {
    console.warn(
    "API_KEY is not set in environment variables. AI features will be disabled. " +
    "Please set the API_KEY to interact with the Gemini API."
  );
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    forecast: {
      type: Type.ARRAY,
      description: "A 24-hour energy consumption forecast, with one data point per hour.",
      items: {
        type: Type.OBJECT,
        properties: {
          usage: {
            type: Type.NUMBER,
            description: "Predicted energy usage in kWh.",
          },
        },
      },
    },
    anomalies: {
      type: Type.ARRAY,
      description: "A list of detected anomalies from the recent data.",
      items: {
        type: Type.OBJECT,
        properties: {
          text: {
            type: Type.STRING,
            description: "A concise description of the anomaly.",
          },
          severity: {
            type: Type.STRING,
            description: "Severity of the anomaly: 'low', 'medium', or 'high'.",
          },
        },
      },
    },
    suggestions: {
      type: Type.ARRAY,
      description: "A list of actionable suggestions to optimize energy usage.",
      items: {
        type: Type.OBJECT,
        properties: {
          text: {
            type: Type.STRING,
            description: "The optimization suggestion.",
          },
        },
      },
    },
  },
  required: ["forecast", "anomalies", "suggestions"],
};


export const getEnergyInsights = async (
  historicalData: EnergyDataPoint[]
): Promise<GeminiResponse> => {
  if (!process.env.API_KEY) {
     return {
      forecast: Array.from({ length: 24 }, () => ({ usage: 5 + Math.random() * 5 })),
      anomalies: [{ text: 'Mock anomaly: Unusual spike in HVAC usage detected.', severity: 'high' }],
      suggestions: [
        { text: 'Mock suggestion: Shift server backup jobs to off-peak hours (after 10 PM).' },
        { text: 'Mock suggestion: Consider dimming Zone A lights by 20% during daytime.' }
      ]
    };
  }
  
  const model = "gemini-2.5-flash";

  const prompt = `
    You are an AI energy analyst for an industrial facility.
    Analyze the following recent energy consumption data (in kWh) and provide insights.
    The data represents the last few hours of usage.
    Current time is ${new Date().toISOString()}.

    Data: ${JSON.stringify(historicalData.slice(-10))}

    Based on this data, provide the following in JSON format:
    1.  **forecast**: A 24-hour energy usage forecast, with one value per hour. Assume typical daily patterns.
    2.  **anomalies**: Identify any anomalies in the most recent data points. An anomaly is a sudden spike or dip that deviates significantly from the preceding trend. If there are no anomalies, return an empty array.
    3.  **suggestions**: Provide 2-3 actionable, specific suggestions for reducing energy consumption based on the data.
    `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      }
    });

    const jsonText = response.text.trim();
    const parsedResponse = JSON.parse(jsonText);

    // Validate the parsed response structure
    if (
      !parsedResponse.forecast ||
      !parsedResponse.anomalies ||
      !parsedResponse.suggestions
    ) {
      throw new Error("Invalid response structure from Gemini API");
    }

    return parsedResponse as GeminiResponse;

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to get insights from Gemini API.");
  }
};
