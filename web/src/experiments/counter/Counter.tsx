import { useState } from "react";

import { Button } from "@/components/ui/button";

export function Counter() {
  const [count, setCount] = useState(0);

  return (
    <main className="mx-auto grid min-h-svh max-w-3xl content-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">Counter</h1>
      <Button className="w-fit" onClick={() => setCount((previous) => previous + 1)}>
        Count: {count}
      </Button>
    </main>
  );
}
