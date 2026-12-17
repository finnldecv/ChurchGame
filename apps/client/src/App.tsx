import { useEffect } from "react";
import { connectToChurch, disconnectFromChurch } from "./net/connection";
import { ConnectionStatus } from "./ui/ConnectionStatus";

export function App() {
  useEffect(() => {
    void connectToChurch();
    return () => {
      void disconnectFromChurch();
    };
  }, []);

  return (
    <main className="bg-bg-base flex h-full flex-col items-center justify-center gap-3 px-4">
      <h1 className="text-text-inverse font-serif text-4xl font-semibold">Church Online</h1>
      <p className="text-text-muted">Foundations build</p>
      <ConnectionStatus />
    </main>
  );
}
