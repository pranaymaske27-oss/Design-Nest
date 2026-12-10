import { GoogleGenAI, Type } from '@google/genai';
import fs from 'fs';
import { db } from '../database/db.ts';
import type {
  FloorPlanConfig,
  LightingRecommendation,
  PaletteColor,
  RoomAnalysis,
  Scene3DConfig,
} from '../../../frontend/src/types.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function logAiCall(userId: number | null, endpoint: string, modelName: string, status: string, latencyMs: number) {
  try {
    db.prepare(
      'INSERT INTO ai_requests_log (user_id, endpoint, model_name, status, latency_ms) VALUES (?, ?, ?, ?, ?)'
    ).run(userId, endpoint, modelName, status, latencyMs);
  } catch {
    // Non-blocking telemetry log
  }
}

export async function analyzeRoomWithGemini(
  imagePathAbs: string,
  mimeType: string,
  userId: number | null
): Promise<RoomAnalysis> {
  const start = Date.now();
  const model = 'gemini-4-hydrogen';
  const ai = getAiClient();
  const base64 = fs.readFileSync(imagePathAbs).toString('base64');

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              data: base64,
              mimeType,
            },
          },
          {
            text: `Analyze this interior room photograph for a professional interior design platform.
CRITICAL RULE: Do NOT invent or fabricate exact feet/meter measurements from an ordinary 2D photograph. For availableSpace, describe spatial proportions qualitatively (e.g. "Compact urban footprint with open central floor area") and in measurementPrompt ask the user to enter their measured room width, length, and ceiling height when precise 2D floor planning is needed.
Provide structured observations for roomCategory, walls, floor, ceiling, doorsAndWindows, existingFurniture, lightingConditions, availableSpace, dominantColors (with realistic hex codes), designOpportunities, and measurementPrompt.`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a senior architectural interior designer. Inspect room photographs accurately and conservatively. Never fabricate exact room dimensions from a single photo.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            roomCategory: { type: Type.STRING },
            walls: { type: Type.STRING },
            floor: { type: Type.STRING },
            ceiling: { type: Type.STRING },
            doorsAndWindows: { type: Type.STRING },
            existingFurniture: { type: Type.ARRAY, items: { type: Type.STRING } },
            lightingConditions: { type: Type.STRING },
            availableSpace: { type: Type.STRING },
            dominantColors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  hex: { type: Type.STRING },
                },
              },
            },
            designOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
            measurementPrompt: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as RoomAnalysis;
    logAiCall(userId, '/api/rooms/analyze', model, 'success', Date.now() - start);
    return parsed;
  } catch (err) {
    logAiCall(userId, '/api/rooms/analyze', model, 'error', Date.now() - start);
    throw err;
  }
}

export interface GeneratedDesignBundle {
  title: string;
  conceptSummary: string;
  palette: PaletteColor[];
  lightingPlan: LightingRecommendation[];
  floorPlan: FloorPlanConfig;
  scene3D: Scene3DConfig;
  variations: {
    title: string;
    conceptNotes: string;
    palette: PaletteColor[];
    wallColor: string;
    floorMaterial: Scene3DConfig['floorMaterial'];
    lightingPreset: Scene3DConfig['lightingPreset'];
  }[];
  budgetItems: {
    category: 'Furniture' | 'Lighting' | 'Paint and walls' | 'Flooring' | 'Decoration' | 'Labour' | 'Other expenses';
    name: string;
    quantity: number;
    unitPriceInr: number;
  }[];
}

export async function generateDesignConceptWithGemini(params: {
  userId: number | null;
  roomType: string;
  styleName: string;
  styleSlug: string;
  colorTheme: string;
  budgetInr: number;
  furniturePreferences: string;
  requirements: string;
  widthFt: number;
  lengthFt: number;
  heightFt: number;
  analysis?: RoomAnalysis | null;
  imagePathAbs?: string | null;
  mimeType?: string | null;
}): Promise<GeneratedDesignBundle> {
  const start = Date.now();
  const model = 'gemini-4-hydrogen';
  const ai = getAiClient();

  const roomW_M = Number((params.widthFt * 0.3048).toFixed(2));
  const roomD_M = Number((params.lengthFt * 0.3048).toFixed(2));
  const roomH_M = Number((params.heightFt * 0.3048).toFixed(2));

  const promptText = `Create a cohesive interior design proposal for:
- Room Type: ${params.roomType}
- Style: ${params.styleName}
- Color Theme Preference: ${params.colorTheme}
- Target Budget: ₹${params.budgetInr.toLocaleString('en-IN')} INR
- Room Dimensions: ${params.widthFt} ft × ${params.lengthFt} ft × ${params.heightFt} ft (${roomW_M}m × ${roomD_M}m × ${roomH_M}m)
- Furniture Preferences: ${params.furniturePreferences || 'Balanced essentials for this room type'}
- Special Requirements: ${params.requirements || 'Maximize daylight, circulation, and cohesive materiality'}
${params.analysis ? `- Room Photo Observations: ${JSON.stringify(params.analysis)}` : ''}

Return valid JSON matching the schema:
1. "title": refined architectural project name
2. "conceptSummary": 2-3 clear sentences explaining material, spatial, and lighting strategy
3. "palette": 5 colors with name, hex (#RRGGBB), role (one of: "Primary Wall", "Secondary Surface", "Accent", "Trim & Metal", "Textile"), and finish
4. "lightingPlan": 3-4 layered lighting recommendations (zone, fixtureType, kelvin, lumens, placementNote)
5. "floorMaterial": one of "herringbone_oak", "walnut_plank", "travertine_tile", "terrazzo", "polished_concrete"
6. "lightingPreset": one of "daylight", "golden_hour", "warm_evening", "gallery_crisp"
7. "wallColor": hex string (#RRGGBB)
8. "ceilingColor": hex string (#RRGGBB)
9. "furnitureItems": 5-7 items placed cleanly inside [-${(roomW_M / 2 - 0.6).toFixed(1)}, ${(roomW_M / 2 - 0.6).toFixed(1)}] X and [-${(roomD_M / 2 - 0.6).toFixed(1)}, ${(roomD_M / 2 - 0.6).toFixed(1)}] Z without overlapping. Each item has: name, type (one of "sofa", "bed", "wardrobe", "dining_table", "study_desk", "armchair", "coffee_table", "floor_lamp", "planter", "rug", "cabinet"), xM, zM, rotationY (radians), widthFt, depthFt, color (#RRGGBB), materialFinish (one of "boucle", "velvet", "leather", "oak", "walnut", "brass", "travertine", "linen").
10. "variations": 3 distinct palette/mood variations (title, conceptNotes, wallColor, floorMaterial, lightingPreset, palette of 5 colors).
11. "budgetItems": 6-8 realistic INR itemized renovation estimates fitting near ₹${params.budgetInr} across categories: "Furniture", "Lighting", "Paint and walls", "Flooring", "Decoration", "Labour", "Other expenses".`;

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
  if (params.imagePathAbs && params.mimeType && fs.existsSync(params.imagePathAbs)) {
    parts.push({
      inlineData: {
        data: fs.readFileSync(params.imagePathAbs).toString('base64'),
        mimeType: params.mimeType,
      },
    });
  }
  parts.push({ text: promptText });

  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        systemInstruction:
          'You are a lead interior architect in India designing residential interiors in INR (₹). Produce practical furniture coordinates inside the room bounds and authentic material palettes.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            conceptSummary: { type: Type.STRING },
            wallColor: { type: Type.STRING },
            ceilingColor: { type: Type.STRING },
            floorMaterial: { type: Type.STRING },
            lightingPreset: { type: Type.STRING },
            palette: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  hex: { type: Type.STRING },
                  role: { type: Type.STRING },
                  finish: { type: Type.STRING },
                },
              },
            },
            lightingPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  zone: { type: Type.STRING },
                  fixtureType: { type: Type.STRING },
                  kelvin: { type: Type.STRING },
                  lumens: { type: Type.STRING },
                  placementNote: { type: Type.STRING },
                },
              },
            },
            furnitureItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  type: { type: Type.STRING },
                  xM: { type: Type.NUMBER },
                  zM: { type: Type.NUMBER },
                  rotationY: { type: Type.NUMBER },
                  widthFt: { type: Type.NUMBER },
                  depthFt: { type: Type.NUMBER },
                  color: { type: Type.STRING },
                  materialFinish: { type: Type.STRING },
                },
              },
            },
            variations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  conceptNotes: { type: Type.STRING },
                  wallColor: { type: Type.STRING },
                  floorMaterial: { type: Type.STRING },
                  lightingPreset: { type: Type.STRING },
                  palette: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        hex: { type: Type.STRING },
                        role: { type: Type.STRING },
                        finish: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
            budgetItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  name: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unitPriceInr: { type: Type.NUMBER },
                },
              },
            },
          },
        },
      },
    });

    const raw = JSON.parse((response.text ?? '{}').trim()) as {
      title?: string;
      conceptSummary?: string;
      wallColor?: string;
      ceilingColor?: string;
      floorMaterial?: Scene3DConfig['floorMaterial'];
      lightingPreset?: Scene3DConfig['lightingPreset'];
      palette?: PaletteColor[];
      lightingPlan?: LightingRecommendation[];
      furnitureItems?: Array<{
        name: string;
        type: Scene3DConfig['items'][0]['type'];
        xM: number;
        zM: number;
        rotationY: number;
        widthFt: number;
        depthFt: number;
        color: string;
        materialFinish: Scene3DConfig['items'][0]['materialFinish'];
      }>;
      variations?: Array<{
        title: string;
        conceptNotes: string;
        wallColor: string;
        floorMaterial: Scene3DConfig['floorMaterial'];
        lightingPreset: Scene3DConfig['lightingPreset'];
        palette: PaletteColor[];
      }>;
      budgetItems?: GeneratedDesignBundle['budgetItems'];
    };

    const allowedFloor = new Set(['herringbone_oak', 'walnut_plank', 'travertine_tile', 'terrazzo', 'polished_concrete']);
    const allowedLight = new Set(['daylight', 'golden_hour', 'warm_evening', 'gallery_crisp']);
    const allowedTypes = new Set([
      'sofa', 'bed', 'wardrobe', 'dining_table', 'study_desk', 'armchair', 'coffee_table', 'floor_lamp', 'planter', 'rug', 'cabinet',
    ]);
    const allowedFinish = new Set(['boucle', 'velvet', 'leather', 'oak', 'walnut', 'brass', 'travertine', 'linen']);

    const floorMat = allowedFloor.has(raw.floorMaterial ?? '') ? raw.floorMaterial! : 'herringbone_oak';
    const lightPreset = allowedLight.has(raw.lightingPreset ?? '') ? raw.lightingPreset! : 'golden_hour';

    const items3D = (raw.furnitureItems ?? []).slice(0, 8).map((item, idx) => {
      const clampedX = Math.max(-roomW_M / 2 + 0.55, Math.min(roomW_M / 2 - 0.55, Number(item.xM) || 0));
      const clampedZ = Math.max(-roomD_M / 2 + 0.55, Math.min(roomD_M / 2 - 0.55, Number(item.zM) || 0));
      const itemType = allowedTypes.has(item.type) ? item.type : 'armchair';
      const finish = allowedFinish.has(item.materialFinish) ? item.materialFinish : 'oak';
      return {
        id: `item_${Date.now()}_${idx}`,
        name: item.name || `Piece ${idx + 1}`,
        type: itemType,
        position: [Number(clampedX.toFixed(2)), 0, Number(clampedZ.toFixed(2))] as [number, number, number],
        rotationY: Number(item.rotationY) || 0,
        scale: [1, 1, 1] as [number, number, number],
        color: /^#[0-9A-Fa-f]{6}$/.test(item.color) ? item.color : '#D8CFC2',
        materialFinish: finish,
      };
    });

    const scene3D: Scene3DConfig = {
      roomWidthM: roomW_M,
      roomDepthM: roomD_M,
      roomHeightM: roomH_M,
      wallColor: /^#[0-9A-Fa-f]{6}$/.test(raw.wallColor ?? '') ? raw.wallColor! : '#F3EFE7',
      ceilingColor: /^#[0-9A-Fa-f]{6}$/.test(raw.ceilingColor ?? '') ? raw.ceilingColor! : '#FAF8F4',
      floorMaterial: floorMat,
      lightingPreset: lightPreset,
      items: items3D,
    };

    const floorPlan: FloorPlanConfig = {
      widthFt: params.widthFt,
      lengthFt: params.lengthFt,
      heightFt: params.heightFt,
      openings: [
        { id: 'win_1', type: 'window', wall: 'north', offsetRatio: 0.5, widthFt: Math.min(6, params.widthFt * 0.45) },
        { id: 'door_1', type: 'door', wall: 'south', offsetRatio: 0.22, widthFt: 3 },
      ],
      furniture: items3D.map((it, idx) => {
        const src = raw.furnitureItems?.[idx];
        const wFt = Math.max(1.5, Math.min(params.widthFt * 0.6, Number(src?.widthFt) || 3.5));
        const dFt = Math.max(1.5, Math.min(params.lengthFt * 0.6, Number(src?.depthFt) || 3));
        const xFt = Number(((it.position[0] + roomW_M / 2) / 0.3048).toFixed(1));
        const yFt = Number(((it.position[2] + roomD_M / 2) / 0.3048).toFixed(1));
        return {
          id: it.id,
          label: it.name,
          type: it.type,
          xFt: Math.max(0.5, Math.min(params.widthFt - wFt, xFt - wFt / 2)),
          yFt: Math.max(0.5, Math.min(params.lengthFt - dFt, yFt - dFt / 2)),
          widthFt: wFt,
          depthFt: dFt,
          rotationDeg: Math.round((it.rotationY * 180) / Math.PI),
          color: it.color,
        };
      }),
    };

    logAiCall(params.userId, '/api/designs/generate', model, 'success', Date.now() - start);
    return {
      title: raw.title || `${params.styleName} ${params.roomType}`,
      conceptSummary: raw.conceptSummary || 'Balanced architectural concept tailored to your spatial dimensions and budget.',
      palette: raw.palette ?? [],
      lightingPlan: raw.lightingPlan ?? [],
      floorPlan,
      scene3D,
      variations: (raw.variations ?? []).slice(0, 3).map((v) => ({
        title: v.title,
        conceptNotes: v.conceptNotes,
        palette: v.palette ?? [],
        wallColor: /^#[0-9A-Fa-f]{6}$/.test(v.wallColor) ? v.wallColor : scene3D.wallColor,
        floorMaterial: allowedFloor.has(v.floorMaterial) ? v.floorMaterial : floorMat,
        lightingPreset: allowedLight.has(v.lightingPreset) ? v.lightingPreset : lightPreset,
      })),
      budgetItems: raw.budgetItems ?? [],
    };
  } catch (err) {
    logAiCall(params.userId, '/api/designs/generate', model, 'error', Date.now() - start);
    throw err;
  }
}

export async function chatWithDesignAssistant(params: {
  userId: number | null;
  message: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  activeDesignContext?: string;
}): Promise<{ reply: string; commands: { action: string; value: string | number; label?: string }[] }> {
  const start = Date.now();
  const model = 'gemini-4-hydrogen';
  const ai = getAiClient();

  const historyLines = params.history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'User' : 'Architect'}: ${h.content}`)
    .join('\n');

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `${historyLines ? `Recent conversation:\n${historyLines}\n\n` : ''}Current workspace context: ${params.activeDesignContext || 'No active design selected yet.'}\n\nUser request: ${params.message}`,
      config: {
        systemInstruction: `You are Design Nest's AI Interior Architect. Give concise, practical, India-aware (INR ₹) interior design advice.
When the user asks to modify the current room (e.g., change wall color to beige, switch flooring to walnut, switch lighting to warm evening, switch style to modern minimalist, filter furniture under ₹50,000, or add a furniture piece), include matching structured commands in the "commands" array so the app updates live!
Supported command actions:
- "set_wall_color": value must be a valid hex like "#E8DFD1"
- "set_floor_material": value must be one of "herringbone_oak", "walnut_plank", "travertine_tile", "terrazzo", "polished_concrete"
- "set_lighting": value must be one of "daylight", "golden_hour", "warm_evening", "gallery_crisp"
- "set_style": value must be one of "modern-minimalist", "scandinavian", "luxury-classic", "industrial", "bohemian", "japandi", "contemporary", "traditional-indian", "modern-indian", "mid-century-modern"
- "filter_furniture": value must be a numeric max price in INR (e.g. 50000)
- "add_furniture": value must be one of "sofa", "bed", "wardrobe", "dining_table", "study_desk", "armchair", "coffee_table", "floor_lamp", "planter", "rug", "cabinet"`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            commands: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  action: { type: Type.STRING },
                  value: { type: Type.STRING },
                  label: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      reply?: string;
      commands?: { action: string; value: string; label?: string }[];
    };
    logAiCall(params.userId, '/api/chat', model, 'success', Date.now() - start);
    return {
      reply: parsed.reply || 'Here is my architectural recommendation for your space.',
      commands: (parsed.commands ?? []).map((c) => ({
        action: c.action,
        value: c.action === 'filter_furniture' ? Number(c.value) || 50000 : c.value,
        label: c.label,
      })),
    };
  } catch (err) {
    logAiCall(params.userId, '/api/chat', model, 'error', Date.now() - start);
    throw err;
  }
}
