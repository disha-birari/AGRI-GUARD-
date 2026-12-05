import { NextRequest, NextResponse } from "next/server";

export interface ChatMessage {
  id: string;
  farmerId: string;
  sender: "farmer" | "expert";
  senderName: string;
  text: string;
  timestamp: string;
  crop?: string;
  disease?: string;
}

// Per-farmer chat store (persists for the server session; wire to Supabase chat_messages in production)
const chatMessages: ChatMessage[] = [];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const farmerId = searchParams.get("farmerId");
  const all = searchParams.get("all") === "true";

  const filtered = all || !farmerId
    ? chatMessages
    : chatMessages.filter(m => m.farmerId === farmerId);

  // Build unique farmer threads for Expert Portal
  const threadMap = new Map<string, { farmerId: string; farmerName: string; lastMessage: string; timestamp: string; crop?: string }>();
  for (const m of chatMessages) {
    if (m.sender === "farmer" || !threadMap.has(m.farmerId)) {
      threadMap.set(m.farmerId, {
        farmerId: m.farmerId,
        farmerName: m.sender === "farmer" ? m.senderName : threadMap.get(m.farmerId)?.farmerName || "Farmer",
        lastMessage: m.text,
        timestamp: m.timestamp,
        crop: m.crop || threadMap.get(m.farmerId)?.crop,
      });
    }
  }

  return NextResponse.json({
    messages: filtered,
    threads: Array.from(threadMap.values()),
    updatedAt: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { farmerId, sender, senderName, text, crop, disease } = body;

    if (!sender || !text) {
      return NextResponse.json({ error: "Sender and text are required" }, { status: 400 });
    }

    const timeString = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      farmerId: farmerId || "guest",
      sender,
      senderName: senderName || (sender === "expert" ? "Agronomist" : "Farmer"),
      text,
      timestamp: timeString,
      crop,
      disease,
    };

    chatMessages.push(newMessage);

    return NextResponse.json({
      success: true,
      message: newMessage,
    });
  } catch (err: any) {
    console.error("Chat API post error:", err);
    return NextResponse.json({ error: "Failed to post message" }, { status: 500 });
  }
}
