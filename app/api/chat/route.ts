import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { chatMessageSchema, parseJsonBody } from "@/lib/api-schemas";
import { supabase } from "@/lib/supabase";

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

const chatMessages: ChatMessage[] = [];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const farmerId = searchParams.get("farmerId");
  const all = searchParams.get("all") === "true";

  let sourceList: ChatMessage[] = chatMessages;

  if (supabase) {
    try {
      let query = supabase
        .from("chat_messages")
        .select("*")
        .order("created_at", { ascending: true });
      if (!all && farmerId) {
        query = query.eq("farmer_id", farmerId);
      }
      const { data, error } = await query;
      if (!error && data) {
        sourceList = data.map((row: any) => ({
          id: row.id,
          farmerId: row.farmer_id,
          sender: row.sender,
          senderName: row.sender_name,
          text: row.text,
          timestamp: row.timestamp,
          crop: row.crop || undefined,
          disease: row.disease || undefined,
        }));
      }
    } catch {
      // Fallback to in-memory list
    }
  }

  const filtered =
    all || !farmerId ? sourceList : sourceList.filter(m => m.farmerId === farmerId);

  const threadMap = new Map<
    string,
    { farmerId: string; farmerName: string; lastMessage: string; timestamp: string; crop?: string }
  >();
  for (const m of sourceList) {
    if (m.sender === "farmer" || !threadMap.has(m.farmerId)) {
      threadMap.set(m.farmerId, {
        farmerId: m.farmerId,
        farmerName:
          m.sender === "farmer"
            ? m.senderName
            : threadMap.get(m.farmerId)?.farmerName || "Farmer",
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
    const auth = await requireServerAuth(req);
    if (!auth.ok) return auth.response;
    const parsed = await parseJsonBody(req, chatMessageSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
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

    if (supabase) {
      try {
        await supabase.from("chat_messages").insert([
          {
            id: newMessage.id,
            farmer_id: newMessage.farmerId,
            sender: newMessage.sender,
            sender_name: newMessage.senderName,
            text: newMessage.text,
            timestamp: newMessage.timestamp,
            crop: newMessage.crop || null,
            disease: newMessage.disease || null,
          },
        ]);
      } catch {
        chatMessages.push(newMessage);
      }
    } else {
      chatMessages.push(newMessage);
    }

    return NextResponse.json({
      success: true,
      message: newMessage,
    });
  } catch (err: any) {
    console.error("Chat API post error:", err);
    return NextResponse.json({ error: "Failed to post message" }, { status: 500 });
  }
}
