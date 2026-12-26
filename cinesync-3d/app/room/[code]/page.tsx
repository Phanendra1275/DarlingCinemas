import { sanitizeRoomCode } from "@/lib/constants";
import { TheatreRoomClient } from "@/components/ui/TheatreRoomClient";

interface RoomPageProps {
  params: Promise<{ code: string }>;
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { code } = await params;
  const normalizedCode = sanitizeRoomCode(code);
  return <TheatreRoomClient roomCode={normalizedCode} />;
}
